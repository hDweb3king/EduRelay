
import { useCallback, useEffect, useState } from 'react';
import { getCurrentUser } from 'aws-amplify/auth';
import { generateClient } from 'aws-amplify/data';

import type { Schema } from '../../amplify/data/resource';
import type { AccountProfile } from './Dashboard';

const client = generateClient<Schema>();

type Booking = Schema['Booking']['type'];
type Review = Schema['Review']['type'];

interface BookingManagementProps {
  profile: AccountProfile;
  onBack: () => void;
}

function BookingManagement({
  profile,
  onBack,
}: BookingManagementProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  const [openReviewBookingId, setOpenReviewBookingId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');

  const isStudent = profile.role === 'STUDENT';

  // LOAD BOOKINGS BELONGING TO THE SIGNED-IN USER
  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const user = await getCurrentUser();
      const currentOwner = user.userId;

      const { data, errors } = await client.models.Booking.list({
        limit: 1000,
      });

      if (errors?.length) {
        throw new Error(
          errors.map((item) => item.message).join('; '),
        );
      }

      const myBookings = (data ?? []).filter((booking) =>
        isStudent
          ? booking.studentOwner === currentOwner
          : booking.tutorOwner === currentOwner,
      );

      myBookings.sort(
        (a, b) =>
          new Date(b.sessionStartsAt).getTime() -
          new Date(a.sessionStartsAt).getTime(),
      );

      setBookings(myBookings);
    } catch (err) {
      console.error('Unable to load bookings:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your bookings. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  // LOAD REVIEWS
  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);

    try {
      const { data, errors } = await client.models.Review.list({
        limit: 1000,
      });

      if (errors?.length) {
        throw new Error(
          errors.map((item) => item.message).join('; '),
        );
      }

      setReviews(data ?? []);
    } catch (err) {
      console.error('Unable to load reviews:', err);

      setActionError(
        err instanceof Error
          ? `Unable to load reviews: ${err.message}`
          : 'Unable to load reviews.',
      );
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
    void loadReviews();
  }, [loadBookings, loadReviews]);

  // FIND A REVIEW FOR A BOOKING
  const getBookingReview = (bookingId: string) => {
    return reviews.find((review) => review.bookingId === bookingId);
  };

  // UPDATE BOOKING STATUS
  const updateStatus = async (
    bookingId: string,
    status: 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'COMPLETED',
  ) => {
    const confirmationMessage =
      status === 'CONFIRMED'
        ? 'Are you sure you want to confirm this lesson request?'
        : status === 'DECLINED'
          ? 'Are you sure you want to decline this lesson request?'
          : status === 'COMPLETED'
            ? 'Are you sure this lesson has been completed?'
            : 'Are you sure you want to cancel this booking?';

    if (!window.confirm(confirmationMessage)) return;

    setBusyBookingId(bookingId);
    setActionError('');

    try {
      const { data, errors } =
        await client.mutations.updateBookingStatus({
          bookingId,
          status,
        });

      if (errors?.length) {
        throw new Error(
          errors.map((item) => item.message).join('; '),
        );
      }

      if (!data) {
        throw new Error('The booking status could not be updated.');
      }

      await loadBookings();
    } catch (err) {
      console.error('Booking status update failed:', err);

      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to update this booking. Please try again.',
      );
    } finally {
      setBusyBookingId(null);
    }
  };

  // OPEN REVIEW FORM
  const openReviewForm = (bookingId: string) => {
    setOpenReviewBookingId(bookingId);
    setReviewRating(5);
    setReviewComment('');
    setReviewMessage('');
    setActionError('');
  };

  // SUBMIT STUDENT REVIEW
  const submitReview = async (bookingId: string) => {
    if (reviewRating < 1 || reviewRating > 5) {
      setActionError('Please select a rating between 1 and 5 stars.');
      return;
    }

    if (getBookingReview(bookingId)) {
      setActionError('You have already reviewed this lesson.');
      return;
    }

    setSubmittingReview(true);
    setActionError('');
    setReviewMessage('');

    try {
      const { data, errors } =
        await client.mutations.createTutorReview({
          bookingId,
          rating: reviewRating,
          comment: reviewComment.trim() || undefined,
        });

      if (errors?.length) {
        throw new Error(
          errors.map((item) => item.message).join('; '),
        );
      }

      if (!data) {
        throw new Error('Your review could not be submitted.');
      }

      setReviewMessage('Your review has been submitted successfully.');
      setOpenReviewBookingId(null);
      setReviewComment('');
      setReviewRating(5);

      await loadReviews();
    } catch (err) {
      console.error('Review submission failed:', err);

      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your review. Please try again.',
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  // FORMAT SESSION DATE
  const formatDate = (value: string) => {
    return new Date(value).toLocaleString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  // FORMAT BOOKING STATUS
  const formatStatus = (status: string | null | undefined) => {
    if (!status) return 'Unknown';

    return status.charAt(0) + status.slice(1).toLowerCase();
  };

  return (
    <main className="dashboard-page booking-management-page">

      {/* PAGE HEADER */}
      <section className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">
            {isStudent ? 'STUDENT WORKSPACE' : 'TUTOR WORKSPACE'}
          </span>

          <h1>
            {isStudent ? 'My Bookings' : 'Lesson Requests'}
          </h1>

          <p>
            {isStudent
              ? 'Track your tutorial requests and manage your upcoming learning sessions.'
              : 'Review student lesson requests and manage your teaching commitments.'}
          </p>
        </div>

        <div className="dashboard-role">
          {isStudent ? '🎓 Student' : '👨‍🏫 Tutor'}
        </div>
      </section>

      {/* BOOKINGS HEADING */}
      <div className="booking-management-heading">
        <div>
          <h2>
            {isStudent ? 'Your tutorial bookings' : 'Incoming requests'}
          </h2>

          <p>
            {bookings.length}{' '}
            {bookings.length === 1 ? 'booking' : 'bookings'} found
          </p>
        </div>

        <button
          className="btn btn-outline"
          onClick={() => {
            void loadBookings();
            void loadReviews();
          }}
          disabled={loading || reviewsLoading}
        >
          {loading || reviewsLoading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* ERROR MESSAGES */}
      {error && (
        <div className="booking-error" role="alert">
          {error}

          <button onClick={() => void loadBookings()}>
            Try again
          </button>
        </div>
      )}

      {actionError && (
        <div className="booking-error" role="alert">
          {actionError}
        </div>
      )}

      {reviewMessage && (
        <div className="booking-success" role="status">
          {reviewMessage}
        </div>
      )}

      {/* LOADING STATE */}
      {loading ? (
        <div className="booking-empty">
          Loading your bookings...
        </div>
      ) : !error && bookings.length === 0 ? (

        /* EMPTY STATE */
        <div className="booking-empty">
          <div className="dashboard-card-icon">📅</div>

          <h3>No bookings yet</h3>

          <p>
            {isStudent
              ? 'When you request a lesson from a tutor, it will appear here.'
              : 'Student lesson requests will appear here when they book your services.'}
          </p>
        </div>
      ) : (

        /* BOOKING LIST */
        <div className="booking-list">
          {bookings.map((booking) => {
            const existingReview = getBookingReview(booking.id);
            const canReview =
              isStudent && booking.status === 'COMPLETED';

            return (
              <article className="booking-card" key={booking.id}>

                {/* BOOKING HEADER */}
                <div className="booking-card-header">
                  <div>
                    <span className="booking-subject-label">
                      LESSON SUBJECT
                    </span>

                    <h3>{booking.subject}</h3>
                  </div>

                  <span
                    className={`booking-status booking-status-${(
                      booking.status ?? 'unknown'
                    ).toLowerCase()}`}
                  >
                    {formatStatus(booking.status)}
                  </span>
                </div>

                {/* BOOKING DETAILS */}
                <div className="booking-details">
                  <div>
                    <span>{isStudent ? 'Tutor' : 'Student'}</span>

                    <strong>
                      {isStudent
                        ? booking.tutorName
                        : booking.studentName}
                    </strong>
                  </div>

                  <div>
                    <span>Session date and time</span>

                    <strong>
                      {formatDate(booking.sessionStartsAt)}
                    </strong>
                  </div>

                  <div>
                    <span>Duration</span>

                    <strong>
                      {booking.durationMinutes
                        ? `${booking.durationMinutes} minutes`
                        : 'Not specified'}
                    </strong>
                  </div>

                  <div>
                    <span>Teaching mode</span>

                    <strong>
                      {booking.deliveryMode === 'ONLINE'
                        ? 'Online'
                        : booking.deliveryMode === 'IN_PERSON'
                          ? 'In person'
                          : 'Not specified'}
                    </strong>
                  </div>

                  {booking.location && (
                    <div>
                      <span>Location</span>

                      <strong>{booking.location}</strong>
                    </div>
                  )}
                </div>

                {/* STUDENT MESSAGE */}
                {booking.studentMessage && (
                  <div className="booking-message">
                    <span>Student message</span>

                    <p>{booking.studentMessage}</p>
                  </div>
                )}

                {/* PENDING BOOKING ACTIONS */}
                {booking.status === 'REQUESTED' && (
                  <div className="booking-actions">

                    {isStudent ? (
                      <button
                        className="btn btn-outline"
                        disabled={busyBookingId === booking.id}
                        onClick={() =>
                          void updateStatus(booking.id, 'CANCELLED')
                        }
                      >
                        {busyBookingId === booking.id
                          ? 'Processing...'
                          : 'Cancel Booking'}
                      </button>
                    ) : (
                      <>
                        <button
                          className="btn btn-primary"
                          disabled={busyBookingId === booking.id}
                          onClick={() =>
                            void updateStatus(booking.id, 'CONFIRMED')
                          }
                        >
                          {busyBookingId === booking.id
                            ? 'Processing...'
                            : 'Confirm Request'}
                        </button>

                        <button
                          className="btn btn-outline"
                          disabled={busyBookingId === booking.id}
                          onClick={() =>
                            void updateStatus(booking.id, 'DECLINED')
                          }
                        >
                          {busyBookingId === booking.id
                            ? 'Processing...'
                            : 'Decline'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* TUTOR-ONLY COMPLETION ACTION */}
                {!isStudent && booking.status === 'CONFIRMED' && (
                  <div className="booking-actions">
                    <button
                      className="btn btn-primary"
                      disabled={busyBookingId === booking.id}
                      onClick={() =>
                        void updateStatus(booking.id, 'COMPLETED')
                      }
                    >
                      {busyBookingId === booking.id
                        ? 'Processing...'
                        : 'Mark as Completed'}
                    </button>
                  </div>
                )}

                {/* STUDENT REVIEW SECTION */}
                {canReview && (
                  <div className="booking-review-section">
                    <div className="booking-message">
                      <strong>Lesson Review</strong>
                    </div>

                    {reviewsLoading ? (
                      <p>Checking review status...</p>
                    ) : existingReview ? (
                      <div className="booking-existing-review">
                        <p>
                          <strong>Your rating:</strong>{' '}
                          <span aria-label={`${existingReview.rating} out of 5 stars`}>
                            {'★'.repeat(existingReview.rating)}
                            {'☆'.repeat(5 - existingReview.rating)}
                          </span>
                        </p>

                        {existingReview.comment && (
                          <p>{existingReview.comment}</p>
                        )}

                        <p>You have already reviewed this lesson.</p>
                      </div>
                    ) : (
                      <>
                        <p>
                          Your lesson is complete. Share your experience
                          by rating your tutor.
                        </p>

                        <div className="booking-actions">
                          <button
                            className="btn btn-primary"
                            onClick={() => openReviewForm(booking.id)}
                            disabled={submittingReview}
                          >
                            Write a Review
                          </button>
                        </div>

                        {openReviewBookingId === booking.id && (
                          <div className="booking-review-form">
                            <label>
                              Your rating
                            </label>

                            <div
                              className="booking-star-rating"
                              role="group"
                              aria-label="Choose a rating from 1 to 5 stars"
                            >
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                                  aria-pressed={reviewRating === star}
                                  onClick={() => setReviewRating(star)}
                                  disabled={submittingReview}
                                  className={
                                    star <= reviewRating
                                      ? 'booking-star booking-star-active'
                                      : 'booking-star'
                                  }
                                >
                                  ★
                                </button>
                              ))}
                            </div>

                            <label htmlFor={`review-comment-${booking.id}`}>
                              Your comment
                            </label>

                            <textarea
                              id={`review-comment-${booking.id}`}
                              value={reviewComment}
                              onChange={(event) =>
                                setReviewComment(event.target.value)
                              }
                              placeholder="Share your experience with this tutor..."
                              rows={4}
                              maxLength={1000}
                              disabled={submittingReview}
                            />

                            <div className="booking-actions">
                              <button
                                className="btn btn-primary"
                                onClick={() =>
                                  void submitReview(booking.id)
                                }
                                disabled={submittingReview || reviewsLoading}
                              >
                                {submittingReview
                                  ? 'Submitting...'
                                  : 'Submit Review'}
                              </button>

                              <button
                                className="btn btn-outline"
                                onClick={() => {
                                  setOpenReviewBookingId(null);
                                  setReviewComment('');
                                  setReviewRating(5);
                                  setActionError('');
                                }}
                                disabled={submittingReview}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

              </article>
            );
          })}
        </div>
      )}

      {/* BACK TO DASHBOARD */}
      <button
        className="btn btn-outline booking-back-button"
        onClick={onBack}
      >
        ← Back to Dashboard
      </button>

    </main>
  );
}

export default BookingManagement;
