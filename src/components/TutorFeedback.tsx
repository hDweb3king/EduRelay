
import { useEffect, useMemo, useState } from 'react';
import { getCurrentUser } from 'aws-amplify/auth';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

type Review = Schema['Review']['type'];

function TutorFeedback() {
  const client = useMemo(() => generateClient<Schema>(), []);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [status, setStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadTutorFeedback() {
      try {
        const user = await getCurrentUser();

        // Find the tutor profile belonging to this account.
        const { data: tutorProfiles, errors: profileErrors } =
          await client.models.TutorProfile.list({
            limit: 1000,
          });

        if (profileErrors?.length) {
          throw new Error(
            profileErrors.map((item) => item.message).join('; '),
          );
        }

        const tutorProfile = tutorProfiles?.find((profile) => {
          const owner = profile.owner;

          return (
            owner === user.username ||
            owner === user.userId ||
            owner === `${user.userId}::${user.username}`
          );
        });

        if (!tutorProfile) {
          if (active) {
            setReviews([]);
            setStatus('ready');
          }
          return;
        }

        // Retrieve reviews associated with this tutor profile only.
        const { data: tutorReviews, errors: reviewErrors } =
          await client.models.Review.list({
            filter: {
              tutorProfileId: {
                eq: tutorProfile.id,
              },
            },
            limit: 1000,
          });

        if (reviewErrors?.length) {
          throw new Error(
            reviewErrors.map((item) => item.message).join('; '),
          );
        }

        if (!active) return;

        const sortedReviews = [...(tutorReviews ?? [])].sort(
          (a, b) =>
            new Date(b.createdAt ?? 0).getTime() -
            new Date(a.createdAt ?? 0).getTime(),
        );

        setReviews(sortedReviews);
        setStatus('ready');
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to load your student feedback.',
        );

        setStatus('error');
      }
    }

    void loadTutorFeedback();

    return () => {
      active = false;
    };
  }, [client]);

  const totalReviews = reviews.length;

  const averageRating =
    totalReviews > 0
      ? reviews.reduce(
          (total, review) => total + (review.rating ?? 0),
          0,
        ) / totalReviews
      : 0;

  function renderStars(rating: number) {
    return '★'.repeat(rating) + '☆'.repeat(5 - rating);
  }

  return (
    <section className="tutor-feedback-section">
      <div className="tutor-feedback-heading">
        <span className="dashboard-eyebrow">
          STUDENT FEEDBACK
        </span>

        <h2>Reviews from Your Students</h2>

        <p>
          See how learners rate their experience with your teaching.
        </p>
      </div>

      {status === 'loading' && (
        <p>Loading your student feedback...</p>
      )}

      {status === 'error' && (
        <div className="profile-error">
          <p>{errorMessage}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Refresh Page
          </button>
        </div>
      )}

      {status === 'ready' && (
        <>
          <div className="tutor-feedback-summary">
            <div className="tutor-feedback-stat">
              <strong>{averageRating.toFixed(1)} / 5</strong>
              <span>{renderStars(Math.round(averageRating))}</span>
              <small>Average rating</small>
            </div>

            <div className="tutor-feedback-stat">
              <strong>{totalReviews}</strong>
              <small>
                {totalReviews === 1 ? 'Student review' : 'Student reviews'}
              </small>
            </div>
          </div>

          {totalReviews === 0 ? (
            <div className="tutor-feedback-empty">
              <div>⭐</div>
              <h3>No reviews yet</h3>
              <p>
                Student reviews will appear here after learners
                complete lessons and submit their feedback.
              </p>
            </div>
          ) : (
            <div className="tutor-feedback-list">
              {reviews.map((review) => (
                <article
                  className="tutor-feedback-card"
                  key={review.id}
                >
                  <div className="tutor-feedback-card-header">
                    <div>
                      <h3>{review.studentName}</h3>
                      <span className="tutor-feedback-stars">
                        {renderStars(review.rating ?? 0)}
                      </span>
                    </div>

                    <span className="tutor-feedback-rating">
                      {review.rating ?? 0}/5
                    </span>
                  </div>

                  <p>
                    {review.comment?.trim() ||
                      'The student submitted a rating without a written comment.'}
                  </p>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default TutorFeedback;
