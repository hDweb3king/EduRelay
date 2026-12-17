
import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto';

import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';

import {
  getAmplifyDataClientConfig,
} from '@aws-amplify/backend/function/runtime';

import type { Schema } from '../../data/resource';

// Preserve Amplify's complete Lambda environment.
const env = process.env as unknown as
  Parameters<typeof getAmplifyDataClientConfig>[0];

const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
const paystackWebhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;

if (!paystackSecretKey || !paystackWebhookSecret) {
  throw new Error(
    'Paystack environment secrets are not configured.',
  );
}

const { resourceConfig, libraryOptions } =
  await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

interface PaystackEvent {
  event?: string;
  data?: {
    reference?: string;
    status?: string;
    amount?: number;
    currency?: string;
    metadata?: {
      userOwner?: string;
      purpose?: string;
      courseId?: string | null;
    };
  };
}

interface LambdaEvent {
  headers?: Record<string, string | undefined>;
  body?: string | null;
  isBase64Encoded?: boolean;
}

interface LambdaResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

function response(
  statusCode: number,
  message: string,
): LambdaResponse {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message }),
  };
}

function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | undefined,
): boolean {
  if (!signatureHeader) {
    return false;
  }

  const timestampMatch = signatureHeader.match(/(?:^|,)t=(\d+)/);
  const signatureMatches = [
    ...signatureHeader.matchAll(/(?:^|,)v1=([^,:]+):([a-fA-F0-9]+)/g),
  ];

  if (!timestampMatch || signatureMatches.length === 0) {
    return false;
  }

  const timestamp = Number(timestampMatch[1]);

  if (!Number.isFinite(timestamp)) {
    return false;
  }

  const currentTime = Math.floor(Date.now() / 1000);

  // Reject signatures older than five minutes or too far in the future.
  if (Math.abs(currentTime - timestamp) > 300) {
    return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;

  for (const match of signatureMatches) {
    const keyId = match[1];
    const receivedSignature = match[2];

    const expectedSignature = createHmac(
      'sha512',
      paystackWebhookSecret!,
    )
      .update(signedPayload)
      .digest('hex');

    const received = Buffer.from(receivedSignature, 'hex');
    const expected = Buffer.from(expectedSignature, 'hex');

    if (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    ) {
      return true;
    }
  }

  return false;
}

async function verifyTransaction(
  reference: string,
): Promise<{
  status: string;
  reference: string;
  amount: number;
  currency: string;
}> {
  const result = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
    },
  );

  const payload = await result.json() as {
    status: boolean;
    message?: string;
    data?: {
      status?: string;
      reference?: string;
      amount?: number;
      currency?: string;
    };
  };

  if (
    !result.ok ||
    !payload.status ||
    !payload.data
  ) {
    throw new Error(
      payload.message ?? 'Unable to verify Paystack transaction.',
    );
  }

  return {
    status: payload.data.status ?? '',
    reference: payload.data.reference ?? '',
    amount: payload.data.amount ?? 0,
    currency: payload.data.currency ?? '',
  };
}

export const handler = async (
  event: LambdaEvent,
): Promise<LambdaResponse> => {
  try {
    const signature =
      event.headers?.['paystack-signature'] ??
      event.headers?.['Paystack-Signature'] ??
      event.headers?.['PAYSTACK-SIGNATURE'];

    if (!event.body) {
      return response(400, 'Webhook body is missing.');
    }

    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;

    if (!verifyPaystackSignature(rawBody, signature)) {
      return response(401, 'Invalid Paystack signature.');
    }

    const payload = JSON.parse(rawBody) as PaystackEvent;

    // Only successful charges can grant access.
    if (payload.event !== 'charge.success') {
      return response(200, 'Event received and ignored.');
    }

    const reference = payload.data?.reference;

    if (!reference) {
      return response(400, 'Transaction reference is missing.');
    }

    // Find the corresponding internal payment.
    const {
      data: payments,
      errors: paymentErrors,
    } = await client.models.Payment.list({
      filter: {
        reference: { eq: reference },
      },
      limit: 10,
    });

    if (paymentErrors?.length) {
      console.error('Payment lookup failed:', paymentErrors);
      return response(500, 'Unable to retrieve payment record.');
    }

    const payment = payments.find(
      item => item.reference === reference,
    );

    if (!payment) {
      console.error('Unknown Paystack reference:', reference);
      return response(200, 'Unknown payment reference ignored.');
    }

    // Independently verify the transaction with Paystack.
    const transaction = await verifyTransaction(reference);

    if (
      transaction.status !== 'success' ||
      transaction.reference !== payment.reference ||
      transaction.amount !== payment.amountKobo ||
      transaction.currency !== payment.currency ||
      transaction.currency !== 'NGN'
    ) {
      console.error(
        'Payment verification mismatch:',
        reference,
      );

      return response(400, 'Transaction verification failed.');
    }

    // Ensure the webhook belongs to the recorded payment.
    if (
      payload.data?.reference !== payment.reference ||
      payload.data?.amount !== payment.amountKobo ||
      payload.data?.currency !== payment.currency
    ) {
      return response(400, 'Webhook payment details do not match.');
    }

    // Mark payment successful.
    if (payment.status !== 'SUCCESS') {
      const {
        errors: updateErrors,
      } = await client.models.Payment.update({
        id: payment.id,
        status: 'SUCCESS',
        paidAt: new Date().toISOString(),
      });

      if (updateErrors?.length) {
        console.error(
          'Payment status update failed:',
          updateErrors,
        );
        return response(500, 'Unable to update payment status.');
      }
    }

    // Registration verification.
    if (
      payment.purpose === 'STUDENT_REGISTRATION' ||
      payment.purpose === 'TUTOR_REGISTRATION'
    ) {
      const role = payment.purpose === 'STUDENT_REGISTRATION'
        ? 'STUDENT'
        : 'TUTOR';

      const {
        data: existingRecords,
        errors: verificationErrors,
      } = await client.models.RegistrationVerification.list({
        filter: {
          userOwner: { eq: payment.userOwner },
          isVerified: { eq: true },
        },
        limit: 100,
      });

      if (verificationErrors?.length) {
        console.error(
          'Registration lookup failed:',
          verificationErrors,
        );
        return response(500, 'Unable to update registration.');
      }

      const alreadyVerified = existingRecords.some(
        item => item.role === role,
      );

      if (!alreadyVerified) {
        const {
          errors: createErrors,
        } = await client.models.RegistrationVerification.create({
          userOwner: payment.userOwner,
          role,
          isVerified: true,
          paymentReference: reference,
          verifiedAt: new Date().toISOString(),
        });

        if (createErrors?.length) {
          console.error(
            'Registration verification creation failed:',
            createErrors,
          );
          return response(500, 'Registration verification failed.');
        }
      }

      return response(200, 'Registration payment verified.');
    }

    // Course enrollment.
    if (payment.purpose === 'COURSE_PURCHASE') {
      if (!payment.courseId) {
        return response(400, 'Course ID is missing.');
      }

      const {
        data: existingEnrollments,
        errors: enrollmentErrors,
      } = await client.models.CourseEnrollment.list({
        filter: {
          studentOwner: { eq: payment.userOwner },
          courseId: { eq: payment.courseId },
          status: { eq: 'ACTIVE' },
        },
        limit: 100,
      });

      if (enrollmentErrors?.length) {
        console.error(
          'Enrollment lookup failed:',
          enrollmentErrors,
        );
        return response(500, 'Unable to retrieve enrollment.');
      }

      const alreadyEnrolled = existingEnrollments.some(
        item =>
          item.studentOwner === payment.userOwner &&
          item.courseId === payment.courseId &&
          item.status === 'ACTIVE',
      );

      if (!alreadyEnrolled) {
        const {
          errors: enrollmentCreateErrors,
        } = await client.models.CourseEnrollment.create({
          courseId: payment.courseId,
          studentOwner: payment.userOwner,
          paymentReference: reference,
          status: 'ACTIVE',
          enrolledAt: new Date().toISOString(),
        });

        if (enrollmentCreateErrors?.length) {
          console.error(
            'Course enrollment creation failed:',
            enrollmentCreateErrors,
          );
          return response(500, 'Course enrollment failed.');
        }
      }

      return response(200, 'Course payment verified and enrollment active.');
    }

    return response(200, 'Payment processed.');
  } catch (error) {
    console.error('Paystack webhook processing error:', error);
    return response(500, 'Webhook processing failed.');
  }
};
