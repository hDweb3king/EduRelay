
import { useCallback, useEffect, useMemo, useState } from 'react';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

import TutorBookingForm from './TutorBookingForm';

import '../App.css';

type TutorProfile = Schema['TutorProfile']['type'];
type Review = Schema['Review']['type'];
type TeachingFilter = 'ALL' | 'ONLINE' | 'IN_PERSON';

interface TutorMarketplaceProps {
  onBack: () => void;
}

function TutorMarketplace({ onBack }: TutorMarketplaceProps) {
  const client = useMemo(() => generateClient<Schema>(), []);

  const [tutors, setTutors] = useState<TutorProfile[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedTutor, setSelectedTutor] =
    useState<TutorProfile | null>(null);

  const [search, setSearch] = useState('');

  const [teachingFilter, setTeachingFilter] =
    useState<TeachingFilter>('ALL');

  const [loading, setLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // RETRIEVE REGISTERED TUTORS FROM AWS
  const loadTutors = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');

    try {
      const { data, errors } = await client.models.TutorProfile.list({
  limit: 1000,
  selectionSet: [
    'id',
    'fullName',
    'headline',
    'bio',
    'subjects',
    'qualifications',
    'experienceYears',
    'hourlyRate',
    'currency',
    'teachingMode',
    'location',
    'isAvailable',
  ],
});

      if (errors?.length) {
        throw new Error(
          errors.map((item) => item.message).join('; '),
        );
      }

      setTutors(data as TutorProfile[]);
    } catch (error) {
      console.error('Tutor marketplace error:', error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to retrieve tutor profiles.',
      );
    } finally {
      setLoading(false);
    }
  }, [client]);

  // RETRIEVE STUDENT REVIEWS FROM AWS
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
    } catch (error) {
      console.error('Tutor reviews error:', error);

      setReviews([]);

      setErrorMessage(
        error instanceof Error
          ? `Unable to retrieve tutor reviews: ${error.message}`
          : 'Unable to retrieve tutor reviews.',
      );
    } finally {
      setReviewsLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadTutors();
    void loadReviews();
  }, [loadTutors, loadReviews]);

  // CALCULATE AVERAGE RATINGS FOR EACH TUTOR
  const reviewSummaries = useMemo(() => {
    const summaries = new Map<
      string,
      { totalRating: number; count: number; average: number }
    >();

    reviews.forEach((review) => {
      const rating = Number(review.rating ?? 0);

      if (rating < 1 || rating > 5) return;

      const existing = summaries.get(review.tutorProfileId) ?? {
        totalRating: 0,
        count: 0,
        average: 0,
      };

      existing.totalRating += rating;
      existing.count += 1;
      existing.average = existing.totalRating / existing.count;

      summaries.set(review.tutorProfileId, existing);
    });

    return summaries;
  }, [reviews]);

  // SEARCH AND FILTER TUTORS
  const filteredTutors = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return tutors
      .filter((tutor) => {
        const searchableText = [
          tutor.fullName,
          tutor.headline ?? '',
          tutor.bio ?? '',
          tutor.location ?? '',
          ...(tutor.subjects ?? []),
          ...(tutor.qualifications ?? []),
        ]
          .join(' ')
          .toLowerCase();

        const matchesSearch =
          !searchTerm || searchableText.includes(searchTerm);

        const matchesTeachingMode =
          teachingFilter === 'ALL' ||
          tutor.teachingMode === 'BOTH' ||
          tutor.teachingMode === teachingFilter;

        return matchesSearch && matchesTeachingMode;
      })
      .sort(
        (first, second) =>
          Number(Boolean(second.isAvailable)) -
          Number(Boolean(first.isAvailable)),
      );
  }, [tutors, search, teachingFilter]);

  // FORMAT TUTOR RATES
  function formatRate(tutor: TutorProfile) {
    if (
      tutor.hourlyRate === null ||
      tutor.hourlyRate === undefined
    ) {
      return 'Rate not specified';
    }

    const currency = tutor.currency || 'NGN';

    return `${currency} ${tutor.hourlyRate.toLocaleString('en-NG')} / hour`;
  }

  // FORMAT TEACHING MODE
  function formatTeachingMode(
    mode: TutorProfile['teachingMode'],
  ) {
    switch (mode) {
      case 'ONLINE':
        return 'Online lessons';
      case 'IN_PERSON':
        return 'Physical lessons';
      case 'BOTH':
        return 'Online and physical';
      default:
        return 'Teaching method not specified';
    }
  }

  // FORMAT STAR DISPLAY
  function renderStars(rating: number) {
    const roundedRating = Math.round(rating);

    return (
      <span
        className="tutor-rating-stars"
        aria-label={`${rating.toFixed(1)} out of 5 stars`}
      >
        {'★'.repeat(roundedRating)}
        {'☆'.repeat(5 - roundedRating)}
      </span>
    );
  }

  function closeBookingForm() {
    setSelectedTutor(null);
  }

  return (
    <main className="tutor-marketplace-page">
      <div className="marketplace-topbar">
        <button
          type="button"
          className="btn btn-outline"
          onClick={onBack}
        >
          ← Back to Dashboard
        </button>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            void loadTutors();
            void loadReviews();
          }}
          disabled={loading || reviewsLoading}
        >
          {loading || reviewsLoading
            ? 'Refreshing...'
            : 'Refresh Tutors'}
        </button>
      </div>

      <section className="marketplace-hero">
        <span className="dashboard-eyebrow">
          EDURELAY LEARNING NETWORK
        </span>

        <h1>Find the Right Tutor for You</h1>

        <p>
          Discover educators, compare their expertise and find
          teaching support that matches your learning needs.
        </p>
      </section>

      {/* SEARCH AND FILTERS */}
      <section className="marketplace-search-panel">
        <div className="marketplace-search-field">
          <label htmlFor="tutor-search">
            Search tutors
          </label>

          <input
            id="tutor-search"
            type="search"
            placeholder="Search by name, subject, qualification or location..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="marketplace-filter-field">
          <label htmlFor="teaching-filter">
            Teaching preference
          </label>

          <select
            id="teaching-filter"
            value={teachingFilter}
            onChange={(event) =>
              setTeachingFilter(event.target.value as TeachingFilter)
            }
          >
            <option value="ALL">All teaching methods</option>
            <option value="ONLINE">Online</option>
            <option value="IN_PERSON">Physical</option>
          </select>
        </div>
      </section>

      {/* TUTOR LISTINGS */}
      <section className="marketplace-results">
        <div className="marketplace-results-heading">
          <div>
            <h2>Registered Tutors</h2>

            <p>
              {loading
                ? 'Retrieving tutor profiles...'
                : `${filteredTutors.length} tutor${filteredTutors.length === 1 ? '' : 's'} found`}
            </p>
          </div>
        </div>

        {loading && (
          <div className="marketplace-message">
            <h3>Finding tutors...</h3>
            <p>
              Connecting to the EduRelay tutor database.
            </p>
          </div>
        )}

        {!loading && errorMessage && (
          <div className="marketplace-message marketplace-error">
            <h3>Unable to load marketplace data</h3>
            <p>{errorMessage}</p>

            <button
              className="btn btn-primary"
              onClick={() => {
                void loadTutors();
                void loadReviews();
              }}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading &&
          !errorMessage &&
          filteredTutors.length === 0 && (
            <div className="marketplace-message">
              <div className="marketplace-empty-icon">👨‍🏫</div>

              <h3>No matching tutor profiles found</h3>

              <p>
                Try another subject, name or teaching preference.
                Newly registered tutors will appear here once their
                profiles have been saved.
              </p>

              {tutors.length > 0 && (
                <button
                  className="btn btn-outline"
                  onClick={() => {
                    setSearch('');
                    setTeachingFilter('ALL');
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          )}

        {!loading &&
          !errorMessage &&
          filteredTutors.length > 0 && (
            <div className="live-tutor-grid">
              {filteredTutors.map((tutor) => {
                const summary = reviewSummaries.get(tutor.id);

                const tutorReviews = reviews
                  .filter(
                    (review) => review.tutorProfileId === tutor.id,
                  )
                  .slice(0, 3);

                return (
                  <article
                    className="live-tutor-card"
                    key={tutor.id}
                  >
                    <div className="live-tutor-header">
                      <div className="live-tutor-avatar">
                        {tutor.fullName.charAt(0).toUpperCase()}
                      </div>

                      <span
                        className={`tutor-availability ${
                          tutor.isAvailable
                            ? 'available'
                            : 'unavailable'
                        }`}
                      >
                        {tutor.isAvailable
                          ? 'Accepting students'
                          : 'Not currently available'}
                      </span>
                    </div>

                    <h3>{tutor.fullName}</h3>

                    <p className="live-tutor-headline">
                      {tutor.headline || 'EduRelay Tutor'}
                    </p>

                    {/* TUTOR RATING */}
                    <div className="tutor-rating-summary">
                      {reviewsLoading ? (
                        <span>Loading ratings...</span>
                      ) : summary && summary.count > 0 ? (
                        <>
                          {renderStars(summary.average)}

                          <strong>
                            {summary.average.toFixed(1)} / 5
                          </strong>

                          <span>
                            ({summary.count}{' '}
                            {summary.count === 1 ? 'review' : 'reviews'})
                          </span>
                        </>
                      ) : (
                        <span>No reviews yet</span>
                      )}
                    </div>

                    <div className="live-tutor-detail">
                      <strong>Subjects</strong>

                      <p>
                        {tutor.subjects?.filter(
                          (item): item is string =>
                            typeof item === 'string',
                        ).join(', ') || 'Not specified'}
                      </p>
                    </div>

                    <div className="live-tutor-detail">
                      <strong>Qualifications</strong>

                      <p>
                        {tutor.qualifications?.filter(
                          (item): item is string =>
                            typeof item === 'string',
                        ).join(', ') || 'Not specified'}
                      </p>
                    </div>

                    <div className="live-tutor-meta">
                      <span>
                        <strong>Experience:</strong>{' '}
                        {tutor.experienceYears ?? 0} years
                      </span>

                      <span>
                        <strong>Method:</strong>{' '}
                        {formatTeachingMode(tutor.teachingMode)}
                      </span>

                      <span>
                        <strong>Location:</strong>{' '}
                        {tutor.location || 'Not specified'}
                      </span>
                    </div>

                    {tutor.bio && (
                      <p className="live-tutor-bio">
                        {tutor.bio}
                      </p>
                    )}

                    {/* STUDENT FEEDBACK */}
                    {!reviewsLoading && tutorReviews.length > 0 && (
                      <div className="tutor-review-list">
                        <h4>Student Feedback</h4>

                        {tutorReviews.map((review) => (
                          <div
                            className="tutor-review-item"
                            key={review.id}
                          >
                            <div className="tutor-review-heading">
                              <strong>
                                {review.studentName}
                              </strong>

                              {renderStars(
                                Number(review.rating ?? 0),
                              )}
                            </div>

                            {review.comment ? (
                              <p>{review.comment}</p>
                            ) : (
                              <p>No written comment provided.</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="live-tutor-footer">
                      <strong>{formatRate(tutor)}</strong>

                      <span>EduRelay Tutor</span>

                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!tutor.isAvailable}
                        onClick={() => setSelectedTutor(tutor)}
                      >
                        {tutor.isAvailable
                          ? 'Request a Lesson'
                          : 'Currently Unavailable'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
      </section>

      {/* LESSON REQUEST MODAL */}
      {selectedTutor && (
        <div
          className="booking-overlay"
          onClick={closeBookingForm}
        >
          <div
            className="booking-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Request a tutorial"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="booking-close"
              onClick={closeBookingForm}
              aria-label="Close booking form"
            >
              ×
            </button>

            <TutorBookingForm
              tutor={selectedTutor}
              onClose={closeBookingForm}
              onBooked={() => {
                void loadTutors();
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}

export default TutorMarketplace;
