
import { useState, type FormEvent } from 'react';
import type { Course } from '../types/course';

interface CourseEnrollmentProps {
  course: Course;
  onCancel: () => void;
  onConfirm: (course: Course) => Promise<void>;
}

function CourseEnrollment({
  course,
  onCancel,
  onConfirm,
}: CourseEnrollmentProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!confirmed) {
      setError('Please confirm that you want to enrol in this course.');
      return;
    }

    setSubmitting(true);

    try {
      await onConfirm(course);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to process your enrolment.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isFree = course.isFree;

  const price = isFree
    ? 'FREE'
    : `${course.currency ?? 'NGN'} ${Number(course.price ?? 0).toLocaleString()}`;

  return (
    <section className="course-enrollment">
      <div className="course-enrollment-card">

        <header className="enrollment-header">
          <span className="enrollment-label">
            COURSE REGISTRATION
          </span>

          <h2>Complete Your Enrolment</h2>

          <p>
            Review your course information and confirm your
            enrolment to continue.
          </p>
        </header>

        <div className="enrollment-course-summary">

          <div className="enrollment-course-top">
            <span className="enrollment-course-tag">
              {isFree ? 'FREE COURSE' : 'PAID COURSE'}
            </span>

            <span className="enrollment-price">
              {price}
            </span>
          </div>

          <h3>{course.title}</h3>

          <div className="enrollment-instructor">
            <span>Instructor</span>
            <strong>{course.instructorName}</strong>
          </div>

          <div className="enrollment-benefits">
            <h4>What happens next?</h4>

            <div className="enrollment-benefit">
              <span className="benefit-check">✓</span>
              <p>
                {isFree
                  ? 'No payment is required for this course.'
                  : 'Proceed to secure payment through Paystack.'}
              </p>
            </div>

            <div className="enrollment-benefit">
              <span className="benefit-check">✓</span>
              <p>
                Your enrolment will be associated with your
                EduRelay student account.
              </p>
            </div>

            <div className="enrollment-benefit">
              <span className="benefit-check">✓</span>
              <p>
                Access your enrolled courses through My Learning
                once enrolment is completed.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="courses-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label className="enrollment-confirmation">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={event => setConfirmed(event.target.checked)}
              disabled={submitting}
            />

            <span>
              I have reviewed the course information and confirm
              that I want to enrol in this course.
            </span>
          </label>

          <div className="course-form-actions">
            <button
              type="button"
              className="course-cancel-button"
              onClick={onCancel}
              disabled={submitting}
            >
              Go Back
            </button>

            <button
              type="submit"
              className="course-enroll-submit"
              disabled={submitting || !confirmed}
            >
              {submitting
                ? 'Processing...'
                : isFree
                  ? 'Enrol in Free Course'
                  : 'Proceed to Payment'}
            </button>
          </div>
        </form>

        <p className="enrollment-notice">
          {isFree
            ? 'Free courses do not require a course purchase payment. Student registration verification is still required.'
            : 'Your payment will be processed securely through Paystack.'}
        </p>

      </div>
    </section>
  );
}

export default CourseEnrollment;
