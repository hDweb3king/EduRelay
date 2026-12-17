
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

import {
  getAmplifyDataClientConfig,
} from '@aws-amplify/backend/function/runtime';

import type { Schema } from '../../data/resource';
import { env } from '$amplify/env/update-booking-status';

const { resourceConfig, libraryOptions } =
  await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

export const handler: Schema['updateBookingStatus']['functionHandler'] =
  async (event) => {
    const identity = event.identity;

    if (
      !identity ||
      !('sub' in identity) ||
      typeof identity.sub !== 'string'
    ) {
      throw new Error('Please sign in before managing a booking.');
    }

    const currentOwner = identity.sub;
    const requestedStatus = event.arguments.status;

    const allowedStatuses = [
      'CONFIRMED',
      'DECLINED',
      'CANCELLED',
      'COMPLETED',
    ];

    if (!allowedStatuses.includes(requestedStatus)) {
      throw new Error('This booking status change is not permitted.');
    }

    const { data: booking, errors: bookingErrors } =
      await client.models.Booking.get({
        id: event.arguments.bookingId,
      });

    if (bookingErrors?.length) {
      throw new Error(
        bookingErrors.map(error => error.message).join('; ')
      );
    }

    if (!booking) {
      throw new Error('The booking could not be found.');
    }

    let expectedOwner: string;
    let expectedCurrentStatus: string;

    if (requestedStatus === 'CANCELLED') {
      expectedOwner = booking.studentOwner;
      expectedCurrentStatus = 'REQUESTED';
    } else if (requestedStatus === 'COMPLETED') {
      expectedOwner = booking.tutorOwner;
      expectedCurrentStatus = 'CONFIRMED';
    } else {
      expectedOwner = booking.tutorOwner;
      expectedCurrentStatus = 'REQUESTED';
    }

    if (booking.status !== expectedCurrentStatus) {
      throw new Error(
        requestedStatus === 'COMPLETED'
          ? 'Only confirmed lessons can be marked as completed.'
          : 'Only pending booking requests can be changed.'
      );
    }

    if (currentOwner !== expectedOwner) {
      if (requestedStatus === 'CANCELLED') {
        throw new Error(
          'Only the student who requested this lesson can cancel it.'
        );
      }

      if (requestedStatus === 'COMPLETED') {
        throw new Error(
          'Only the assigned tutor can mark this lesson as completed.'
        );
      }

      throw new Error(
        'Only the assigned tutor can respond to this request.'
      );
    }

    const { data: updatedBooking, errors: updateErrors } =
      await client.models.Booking.update({
        id: booking.id,
        status: requestedStatus,
      });

    if (updateErrors?.length) {
      throw new Error(
        updateErrors.map(error => error.message).join('; ')
      );
    }

    if (!updatedBooking) {
      throw new Error('The booking status could not be updated.');
    }

    return updatedBooking;
  };
