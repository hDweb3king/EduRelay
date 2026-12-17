
import { randomUUID } from 'node:crypto';

import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

import {
  getAmplifyDataClientConfig,
} from '@aws-amplify/backend/function/runtime';

import type { Schema } from '../../data/resource';

const env = process.env as unknown as
  Parameters<typeof getAmplifyDataClientConfig>[0];

const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
const appBaseUrl = process.env.APP_BASE_URL;

if (!paystackSecretKey) {
  throw new Error('PAYSTACK_SECRET_KEY is not configured.');
}

if (!appBaseUrl) {
  throw new Error('APP_BASE_URL is not configured.');
}

const { resourceConfig, libraryOptions } =
  await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

// Registration fees are stored in kobo.
const STUDENT_REGISTRATION_FEE = 50000;
const TUTOR_REGISTRATION_FEE = 100000;

export const handler: Schema['initializePayment']['functionHandler'] =
  async event => {
    // Retrieve the authenticated Cognito identity.
    const identity = event.identity as unknown as {
      sub?: unknown;
      username?: unknown;
      claims?: Record<string, unknown>;
    } | null;

    const subject =
      identity?.sub ?? identity?.claims?.sub;

    const username =
      identity?.username ??
      identity?.claims?.['cognito:username'] ??
      identity?.claims?.username;

    if (
      typeof subject !== 'string' ||
      !subject.trim()
    ) {
      console.error('Authenticated identity is incomplete:', {
        hasIdentity: Boolean(identity),
        identityKeys: identity ? Object.keys(identity) : [],
        claimKeys: identity?.claims
          ? Object.keys(identity.claims)
          : [],
        hasSubject: typeof subject === 'string',
        hasUsername: typeof username === 'string',
      });

      throw new Error(
        'Unable to identify your signed-in account. Please sign in again.'
      );
    }

    // Check both supported Amplify Cognito owner formats.
    const ownerCandidates = Array.from(
  new Set(
    [subject, username].filter(
      (value): value is string => Boolean(value)
    )
  )
);
    const { purpose, courseId } = event.arguments;

    // Retrieve the profile belonging to the authenticated owner.
    const matchingProfiles: NonNullable<
      Awaited<
        ReturnType<typeof client.models.UserProfile.list>
      >['data']
    > = [];
// TEMPORARY DIAGNOSTIC: inspect profiles visible to this Lambda.
const diagnostic = await client.models.UserProfile.list({
  limit: 100,
});

console.log('PROFILE DIAGNOSTIC:', {
  ownerCandidates,
  identitySubject: subject,
  identityUsername: username,
  errors: diagnostic.errors?.map(error => error.message) ?? [],
  returnedCount: diagnostic.data?.length ?? 0,
  matches: (diagnostic.data ?? []).map(profile => ({
    id: profile.id,
    owner: profile.owner,
    matchesCandidate: ownerCandidates.includes(profile.owner ?? ''),
  })),
});
   
for (const owner of [...new Set(ownerCandidates)]) {
  const profiles = (diagnostic.data ?? []).filter(
    profile => profile.owner === owner
  );

  console.log('PROFILE MATCH RESULT:', {
    queriedOwner: owner,
    returnedCount: profiles.length,
    matches: profiles.map(profile => ({
      id: profile.id,
      owner: profile.owner,
    })),
  });

  for (const item of profiles) {
    if (
      !matchingProfiles.some(
        existing => existing.id === item.id
      )
    ) {
      matchingProfiles.push(item);
    }
  }
}


    if (matchingProfiles.length === 0) {
      console.error('No profile matched the authenticated owner.', {
        identityKeys: identity ? Object.keys(identity) : [],
        claimKeys: identity?.claims
          ? Object.keys(identity.claims)
          : [],
        ownerCandidatesChecked: ownerCandidates.length,
      });

      throw new Error(
        'Your account profile could not be found. Please complete your profile before making payment.'
      );
    }

    if (matchingProfiles.length > 1) {
      console.error('Multiple profiles found for this account.');

      throw new Error(
        'Multiple account profiles were found. Please contact support.'
      );
    }

    const profile = matchingProfiles[0];

    if (
      !profile.email?.trim() ||
      !profile.role
    ) {
      throw new Error(
        'Your account profile is incomplete. Please update your profile before making payment.'
      );
    }

    // Use the actual owner value stored on the profile.
    const userOwner = profile.owner;

    if (
      typeof userOwner !== 'string' ||
      !userOwner.trim()
    ) {
      throw new Error(
        'Your account identity could not be verified.'
      );
    }

    let amountKobo = 0;
    let paymentCourseId: string | undefined;

    // Retrieve existing registration verification records.
    const {
      data: verifications,
      errors: verificationErrors,
    } = await client.models.RegistrationVerification.list({
      filter: {
        userOwner: { eq: userOwner },
        isVerified: { eq: true },
      },
      limit: 100,
    });

    if (verificationErrors?.length) {
      console.error(
        'Registration verification lookup failed:',
        verificationErrors
      );

      throw new Error(
        'Unable to check your registration status.'
      );
    }

    const verifiedRegistrations = verifications ?? [];

    // STUDENT REGISTRATION
    if (purpose === 'STUDENT_REGISTRATION') {
      if (profile.role !== 'STUDENT') {
        throw new Error(
          'This payment is only for student registration.'
        );
      }

      if (
        verifiedRegistrations.some(
          item => item.role === 'STUDENT'
        )
      ) {
        throw new Error(
          'Your student registration is already verified.'
        );
      }

      amountKobo = STUDENT_REGISTRATION_FEE;

    // TUTOR REGISTRATION
    } else if (purpose === 'TUTOR_REGISTRATION') {
      if (profile.role !== 'TUTOR') {
        throw new Error(
          'This payment is only for tutor registration.'
        );
      }

      if (
        verifiedRegistrations.some(
          item => item.role === 'TUTOR'
        )
      ) {
        throw new Error(
          'Your tutor registration is already verified.'
        );
      }

      amountKobo = TUTOR_REGISTRATION_FEE;

    // COURSE PURCHASE
    } else if (purpose === 'COURSE_PURCHASE') {
      if (profile.role !== 'STUDENT') {
        throw new Error(
          'Only students can purchase courses.'
        );
      }

      if (
        !verifiedRegistrations.some(
          item => item.role === 'STUDENT'
        )
      ) {
        throw new Error(
          'Verify your student registration first.'
        );
      }

      if (!courseId) {
        throw new Error('A course must be selected.');
      }

      const {
        data: course,
        errors: courseErrors,
      } = await client.models.Course.get({
        id: courseId,
      });

      if (courseErrors?.length || !course) {
        console.error(
          'Course lookup failed:',
          courseErrors
        );

        throw new Error(
          'Course could not be found.'
        );
      }

      if (course.status !== 'PUBLISHED') {
        throw new Error(
          'This course is not available for purchase.'
        );
      }

      if (course.isFree) {
        throw new Error(
          'This course is free. No payment is required.'
        );
      }

      if (
        typeof course.price !== 'number' ||
        !Number.isFinite(course.price) ||
        course.price <= 0
      ) {
        throw new Error(
          'This course has an invalid price.'
        );
      }

      if ((course.currency ?? 'NGN') !== 'NGN') {
        throw new Error(
          'Only NGN payments are currently supported.'
        );
      }

      amountKobo = Math.round(course.price * 100);

      if (
        !Number.isSafeInteger(amountKobo) ||
        amountKobo <= 0
      ) {
        throw new Error(
          'The course payment amount is invalid.'
        );
      }

      paymentCourseId = course.id;

    } else {
      throw new Error(
        'Unsupported payment purpose.'
      );
    }

    // Generate a unique payment reference.
    const reference = `EDURELAY-${randomUUID()}`;

    // Create the pending payment before contacting Paystack.
    const {
      data: payment,
      errors: paymentErrors,
    } = await client.models.Payment.create({
      reference,
      amountKobo,
      currency: 'NGN',
      purpose,
      status: 'PENDING',
      userOwner,
      courseId: paymentCourseId,
    });

    if (paymentErrors?.length || !payment) {
      console.error(
        'Payment record creation failed:',
        paymentErrors
      );

      throw new Error(
        'Unable to create your payment record.'
      );
    }

    try {
      const response = await fetch(
        'https://api.paystack.co/transaction/initialize',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: profile.email.trim(),
            amount: amountKobo,
            currency: 'NGN',
            reference,

            callback_url:
              `${appBaseUrl.replace(/\/+$/, '')}/?payment=callback`,

            metadata: {
              userOwner,
              purpose,
              courseId: paymentCourseId ?? null,
            },
          }),
        }
      );

      const result = await response.json() as {
        status: boolean;
        message?: string;
        data?: {
          authorization_url?: string;
          reference?: string;
        };
      };

      if (
        !response.ok ||
        !result.status ||
        !result.data?.authorization_url ||
        result.data.reference !== reference
      ) {
        throw new Error(
          result.message ??
          'Paystack returned an invalid payment response.'
        );
      }

      return {
        authorizationUrl: result.data.authorization_url,
        reference,
      };

    } catch (error) {
      // Mark the pending payment as failed.
      try {
        const {
          errors: updateErrors,
        } = await client.models.Payment.update({
          id: payment.id,
          status: 'FAILED',
        });

        if (updateErrors?.length) {
          console.error(
            'Could not update failed payment record:',
            updateErrors
          );
        }
      } catch (updateError) {
        console.error(
          'Failed to update payment status:',
          updateError
        );
      }

      console.error(
        'Paystack initialization failed:',
        error
      );

      throw new Error(
        'Payment initialization failed. Please try again.'
      );
    }
  };
