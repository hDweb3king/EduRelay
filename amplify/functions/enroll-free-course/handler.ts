
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

import {
  getAmplifyDataClientConfig,
} from '@aws-amplify/backend/function/runtime';

import type { Schema } from '../../data/resource';
import { env } from '$amplify/env/enroll-free-course';

const { resourceConfig, libraryOptions } =
  await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

export const handler: Schema['enrollFreeCourse']['functionHandler'] =
  async (event) => {
    const identity = event.identity;

    if (
      !identity ||
      !('sub' in identity) ||
      typeof identity.sub !== 'string'
    ) {
      throw new Error('Please sign in before enrolling.');
    }

    const username =
      'username' in identity &&
      typeof identity.username === 'string'
        ? identity.username
        : identity.claims?.['cognito:username'];

    if (typeof username !== 'string' || !username) {
      throw new Error('Unable to verify your account identity.');
    }

    const studentOwner = `${identity.sub}::${username}`;
    const { courseId } = event.arguments;

    if (!courseId) {
      throw new Error('A valid course ID is required.');
    }

    // Verify the student's profile.
    const { data: profiles, errors: profileErrors } =
      await client.models.UserProfile.list({
        filter: {
          owner: { eq: studentOwner },
        },
        limit: 10,
      });

    if (profileErrors?.length) {
      throw new Error(
        profileErrors.map(error => error.message).join('; ')
      );
    }

    const studentProfile = profiles?.find(
      profile => profile.owner === studentOwner
    );

    if (!studentProfile || studentProfile.role !== 'STUDENT') {
      throw new Error('Only registered student accounts can enrol.');
    }

    // Verify student registration.
    const { data: verifications, errors: verificationErrors } =
      await client.models.RegistrationVerification.list({
        filter: {
          userOwner: { eq: studentOwner },
          role: { eq: 'STUDENT' },
          isVerified: { eq: true },
        },
        limit: 10,
      });

    if (verificationErrors?.length) {
      throw new Error(
        verificationErrors.map(error => error.message).join('; ')
      );
    }

    const verified = verifications?.some(
      record =>
        record.userOwner === studentOwner &&
        record.role === 'STUDENT' &&
        record.isVerified === true
    );

    if (!verified) {
      throw new Error(
        'Complete student registration verification before enrolling in courses.'
      );
    }

    // Confirm course availability.
    const { data: course, errors: courseErrors } =
      await client.models.Course.get({ id: courseId });

    if (courseErrors?.length) {
      throw new Error(
        courseErrors.map(error => error.message).join('; ')
      );
    }

    if (!course) {
      throw new Error('Course not found.');
    }

    if (course.status !== 'PUBLISHED') {
      throw new Error('This course is not currently available.');
    }

    if (course.isFree !== true) {
      throw new Error(
        'This course requires payment. Please use the payment option.'
      );
    }

    // Check for an existing active enrolment.
    const { data: existingEnrollments, errors: enrollmentErrors } =
      await client.models.CourseEnrollment.list({
        filter: {
          courseId: { eq: courseId },
          studentOwner: { eq: studentOwner },
        },
        limit: 100,
      });

    if (enrollmentErrors?.length) {
      throw new Error(
        enrollmentErrors.map(error => error.message).join('; ')
      );
    }

    const existingEnrollment = existingEnrollments?.find(
      enrollment =>
        enrollment.courseId === courseId &&
        enrollment.studentOwner === studentOwner &&
        enrollment.status === 'ACTIVE'
    );

    if (existingEnrollment) {
      return existingEnrollment;
    }

    // Create the free-course enrolment.
    const { data: enrollment, errors: createErrors } =
      await client.models.CourseEnrollment.create({
        courseId,
        studentOwner,
        status: 'ACTIVE',
        enrolledAt: new Date().toISOString(),
      });

    if (createErrors?.length) {
      throw new Error(
        createErrors.map(error => error.message).join('; ')
      );
    }

    if (!enrollment) {
      throw new Error('Unable to complete course enrolment.');
    }

    return enrollment;
  };
