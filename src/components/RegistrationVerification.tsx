
import { useEffect, useMemo, useState } from 'react';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

type AccountRole = 'STUDENT' | 'TUTOR';

interface RegistrationVerificationProps {
  role: AccountRole;
}

function RegistrationVerification({
  role,
}: RegistrationVerificationProps) {
  const client = useMemo(
    () => generateClient<Schema>(),
    []
  );

  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const fee = role === 'STUDENT' ? 500 : 1000;

  useEffect(() => {
    let active = true;

    async function checkVerification() {
      try {
        const { data, errors } =
          await client.models.RegistrationVerification.list({
            limit: 1000,
          });

        if (errors?.length) {
          throw new Error(
            errors.map(item => item.message).join('; ')
          );
        }

        const isVerified = data?.some(
          record =>
            record.role === role &&
            record.isVerified === true
        ) ?? false;

        if (active) {
          setVerified(isVerified);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to check your verification status.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void checkVerification();

    return () => {
      active = false;
    };
  }, [client, role]);

  async function handleVerification() {
    setProcessing(true);
    setError('');

    try {
      const purpose =
        role === 'STUDENT'
          ? 'STUDENT_REGISTRATION'
          : 'TUTOR_REGISTRATION';

      const { data, errors } =
        await client.mutations.initializePayment({
          purpose,
        });

      if (errors?.length) {
        throw new Error(
          errors.map(item => item.message).join('; ')
        );
      }

      if (!data?.authorizationUrl) {
        throw new Error(
          'Unable to generate your Paystack checkout link.'
        );
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to start registration verification.'
      );

      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <section className="dashboard-card">
        <h3>Registration Verification</h3>
        <p>Checking your verification status...</p>
      </section>
    );
  }

  return (
    <section className="dashboard-card">
      <div className="dashboard-card-icon">
        {verified ? '✓' : '🔐'}
      </div>

      <h3>Registration Verification</h3>

      {verified ? (
        <>
          <p>
            Your EduRelay {role.toLowerCase()} registration
            has been successfully verified.
          </p>

          <span className="dashboard-status">
            Verified
          </span>
        </>
      ) : (
        <>
          <p>
            Complete your one-time registration verification
            to access EduRelay learning services.
          </p>

          <p>
            Registration fee: <strong>₦{fee.toLocaleString('en-NG')}</strong>
          </p>

          {error && (
            <div className="courses-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleVerification}
            disabled={processing}
          >
            {processing
              ? 'Connecting to Paystack...'
              : 'Verify My Account'}
          </button>
        </>
      )}
    </section>
  );
}

export default RegistrationVerification;
