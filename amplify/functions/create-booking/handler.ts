
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

import {
  getAmplifyDataClientConfig,
} from '@aws-amplify/backend/function/runtime';

import type { Schema } from '../../data/resource';
import { env } from '$amplify/env/create-booking';

const { resourceConfig, libraryOptions } =
  await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

export const handler: Schema['requestTutorBooking']['functionHandler'] =
  async (event) => {
    const identity = event.identity;

    if (
      !identity ||
      !('sub' in identity) ||
      typeof identity.sub !== 'string'
    ) {
      throw new Error('Please sign in before requesting a lesson.');
    }

    const currentOwner = identity.sub;

    const {
      tutorProfileId,
      subject,
      sessionStartsAt,
      durationMinutes,
      deliveryMode,
      location,
      studentMessage,
    } = event.arguments;

    if (!subject?.trim()) {
      throw new Error('Please provide the lesson subject.');
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 15 ||
      durationMinutes > 480
    ) {
      throw new Error('Lesson duration must be between 15 and 480 minutes.');
    }

    const sessionDate = new Date(sessionStartsAt);

    if (
      Number.isNaN(sessionDate.getTime()) ||
      sessionDate.getTime() <= Date.now()
    ) {
      throw new Error('Please select a valid future lesson date and time.');
    }

    if (
      deliveryMode !== 'ONLINE' &&
      deliveryMode !== 'IN_PERSON'
    ) {
      throw new Error('Invalid lesson delivery method.');
    }

    if (
      deliveryMode === 'IN_PERSON' &&
      !location?.trim()
    ) {
      throw new Error('Please provide the physical lesson location.');
    }

    // Retrieve the signed-in student's profile.
    const {
      data: userProfiles,
      errors: userErrors,
    } = await client.models.UserProfile.list({
      limit: 1000,
    });

    if (userErrors?.length) {
      throw new Error(
        userErrors.map(error => error.message).join('; ')
      );
    }

    const studentProfile = userProfiles?.find(profile => {
      const owner = profile.owner ?? '';

      return (
        owner === currentOwner ||
        owner.startsWith(`${currentOwner}::`)
      );
    });

    if (!studentProfile) {
      throw new Error(
        'Your student profile could not be verified. Please complete your profile first.'
      );
    }

    if (studentProfile.role !== 'STUDENT') {
      throw new Error(
        'Only student accounts can request tutor bookings.'
      );
    }

    // Retrieve the selected tutor.
    const {
      data: tutorProfile,
      errors: tutorErrors,
    } = await client.models.TutorProfile.get({
      id: tutorProfileId,
    });

    if (tutorErrors?.length) {
      throw new Error(
        tutorErrors.map(error => error.message).join('; ')
      );
    }

    if (!tutorProfile) {
      throw new Error('The selected tutor could not be found.');
    }

    if (!tutorProfile.owner) {
      throw new Error(
        'The selected tutor profile has no verified owner.'
      );
    }

    if (!tutorProfile.isAvailable) {
      throw new Error(
        'This tutor is currently unavailable for new bookings.'
      );
    }

    // Extract the tutor's Cognito sub from the Amplify owner value.
    const tutorOwner = tutorProfile.owner.split('::')[0];

    if (!tutorOwner) {
      throw new Error('The tutor account could not be verified.');
    }

    if (tutorOwner === currentOwner) {
      throw new Error('You cannot book a lesson with yourself.');
    }

    // Confirm that the tutor teaches the requested subject.
    const tutorSubjects = tutorProfile.subjects ?? [];

    const subjectMatches = tutorSubjects.some(
  item =>
    typeof item === 'string' &&
    item.trim().toLowerCase() === subject.trim().toLowerCase()
);

    if (!subjectMatches) {
      throw new Error(
        'The selected tutor does not list this subject among their teaching subjects.'
      );
    }

    // Confirm that the tutor supports the requested delivery mode.
    const tutorMode = tutorProfile.teachingMode;

    const modeSupported =
      tutorMode === 'BOTH' ||
      tutorMode === deliveryMode;

    if (!modeSupported) {
      throw new Error(
        'The tutor does not support the selected lesson delivery method.'
      );
    }

    // Create the booking using verified server-side profile information.
    const {
      data: booking,
      errors: bookingErrors,
    } = await client.models.Booking.create({
      studentName: studentProfile.fullName,
      studentEmail: studentProfile.email,
      tutorProfileId,
      tutorName: tutorProfile.fullName,
      subject: subject.trim(),
      sessionStartsAt: sessionDate.toISOString(),
      durationMinutes,
      deliveryMode,
      location:
        deliveryMode === 'IN_PERSON'
          ? location?.trim()
          : undefined,
      studentMessage: studentMessage?.trim() || undefined,
      status: 'REQUESTED',
      studentOwner: currentOwner,
      tutorOwner,
    });

    if (bookingErrors?.length) {
      throw new Error(
        bookingErrors.map(error => error.message).join('; ')
      );
    }

    if (!booking) {
      throw new Error('Your lesson request could not be created.');
    }

    return booking;
  };
