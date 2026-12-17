
import { useEffect, useMemo, useState } from 'react';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

type PaymentState =
  | 'checking'
  | 'success'
  | 'failed'
  | 'pending'
  | 'missing';

interface PaymentCallbackProps {
  onContinue: () => void;
}

function PaymentCallback({
  onContinue,
}: PaymentCallbackProps) {
  const client = useMemo(
    () => generateClient<Schema>(),
    []
  );

  const [status, setStatus] =
    useState<PaymentState>('checking');

  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    let attempts = 0;

    const params = new URLSearchParams(
      window.location.search
    );

    const reference =
      params.get('reference') ||
      params.get('trxref');

    if (!reference) {
      setStatus('missing');
      setMessage(
        'No payment reference was found in the return URL.'
      );
      return;
    }

    const paymentReference: string = reference;

    async function checkPayment() {
      try {
        const { data, errors } =
          await client.models.Payment.list({
            filter: {
              reference: {
                eq: paymentReference,
              },
            },
            limit: 10,
          });

        if (errors?.length) {
          throw new Error(
            errors.map(item => item.message).join('; ')
          );
        }

        if (!active) return;

        const payment = data?.find(
          item => item.reference === paymentReference
        );

        if (!payment) {
          attempts += 1;

          if (attempts >= 15) {
            setStatus('pending');
            setMessage(
              'Your payment record is not available yet. Please return to your dashboard and check your verification status.'
            );
          }

          return;
        }

        if (payment.status === 'SUCCESS') {
          setStatus('success');
          setMessage(
            'Your payment has been confirmed successfully.'
          );
          return;
        }

        if (payment.status === 'FAILED') {
          setStatus('failed');
          setMessage(
            'Your payment was not successful. You can try again.'
          );
          return;
        }

        attempts += 1;

        if (attempts >= 15) {
          setStatus('pending');
          setMessage(
            'Your payment is still being confirmed. Please check your dashboard again shortly.'
          );
        }
      } catch (error) {
        if (!active) return;

        setStatus('pending');
        setMessage(
          error instanceof Error
            ? error.message
            : 'Unable to check your payment status.'
        );
      }
    }

    void checkPayment();

    const interval = window.setInterval(() => {
      if (attempts < 15 && active) {
        void checkPayment();
      }
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [client]);

  return (
    <main className="dashboard-page">
      <section className="dashboard-card">
        <div className="dashboard-card-icon">
          {status === 'success'
            ? '✓'
            : status === 'failed'
              ? '✕'
              : '🔐'}
        </div>

        <h2>Payment Confirmation</h2>

        {status === 'checking' ? (
          <p>Checking your payment with EduRelay...</p>
        ) : (
          <p>{message}</p>
        )}

        {status === 'success' && (
          <span className="dashboard-status">
            Payment Confirmed
          </span>
        )}

        {status === 'failed' && (
          <span className="dashboard-status">
            Payment Failed
          </span>
        )}

        {status === 'pending' && (
          <span className="dashboard-status">
            Confirmation Pending
          </span>
        )}

        <button
          type="button"
          className="btn btn-primary"
          onClick={onContinue}
          disabled={status === 'checking'}
        >
          Continue to EduRelay
        </button>
      </section>
    </main>
  );
}

export default PaymentCallback;
