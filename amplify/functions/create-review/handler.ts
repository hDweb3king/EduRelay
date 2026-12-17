
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

import {
  getAmplifyDataClientConfig,
} from '@aws-amplify/backend/function/runtime';

import type { Schema } from '../../data/resource';
import { env } from '$amplify/env/create-review';

const { resourceConfig, libraryOptions } =
  await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

export const handler: Schema['createTutorReview']['functionHandler'] =
  async (event) => {
    // 1. VERIFY AUTHENTICATED USER
    const identity = event.identity;

    if (
      !identity ||
      !('sub' in identity) ||
      typeof identity.sub !== 'string'
    ) {
      throw new Error('Please sign in before submitting a review.');
    }

    const currentOwner = identity.sub;
    const { bookingId, rating, comment } = event.arguments;

    // 2. VALIDATE RATING
    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      throw new Error('Rating must be a whole number between 1 and 5.');
    }

    // 3. FIND THE BOOKING
    const { data: booking, errors: bookingErrors } =
      await client.models.Booking.get({
        id: bookingId,
      });

    if (bookingErrors?.length) {
      throw new Error(
        bookingErrors.map(error => error.message).join('; ')
      );
    }

    if (!booking) {
      throw new Error('The booking could not be found.');
    }

    // 4. VERIFY THE STUDENT OWNS THE BOOKING
    if (booking.studentOwner !== currentOwner) {
      throw new Error(
        'Only the student who requested this lesson can review it.'
      );
    }

    // 5. VERIFY THE LESSON IS COMPLETED
    if (booking.status !== 'COMPLETED') {
      throw new Error(
        'You can only review a lesson after it has been completed.'
      );
    }

    // 6. CHECK FOR AN EXISTING REVIEW
    const { data: existingReviews, errors: reviewErrors } =
      await client.models.Review.list({
        filter: {
          bookingId: {
            eq: booking.id,
          },
        },
        limit: 100,
      });

    if (reviewErrors?.length) {
      throw new Error(
        reviewErrors.map(error => error.message).join('; ')
      );
    }

    if (existingReviews && existingReviews.length > 0) {
      throw new Error(
        'You have already submitted a review for this lesson.'
      );
    }

    // 7. CREATE THE REVIEW USING VERIFIED BOOKING DETAILS
    const { data: newReview, errors: createErrors } =
      await client.models.Review.create({
        bookingId: booking.id,
        tutorProfileId: booking.tutorProfileId,
        studentName: booking.studentName,
        rating,
        comment: comment?.trim() || undefined,
        studentOwner: booking.studentOwner,
        tutorOwner: booking.tutorOwner,
      });

    if (createErrors?.length) {
      throw new Error(
        createErrors.map(error => error.message).join('; ')
      );
    }

    if (!newReview) {
      throw new Error('Your review could not be submitted.');
    }

    return newReview;
  };
