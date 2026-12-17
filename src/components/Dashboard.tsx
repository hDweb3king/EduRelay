
import { useCallback, useEffect, useMemo, useState } from 'react';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

import TutorProfileForm from './TutorProfileForm';
import TutorFeedback from './TutorFeedback';
import CourseManagement from './courses/CourseManagement';

export type AccountRole = 'STUDENT' | 'TUTOR';

export interface AccountProfile {
  fullName: string;
  email: string;
  role: AccountRole;
  instructorOwner?: string;
}

interface DashboardProps {
  profile: AccountProfile;
  onBrowseTutors: () => void;
  onBrowseCourses: () => void;
  onManageBookings: () => void;
}

function Dashboard({
  profile,
  onBrowseTutors,
  onBrowseCourses,
  onManageBookings,
}: DashboardProps) {
  const isStudent = profile.role === 'STUDENT';

  const dataClient = useMemo(
    () => generateClient<Schema>(),
    []
  );

  const [verificationLoading, setVerificationLoading] =
    useState(isStudent);

  const [isVerified, setIsVerified] = useState(false);

  const [verificationError, setVerificationError] =
    useState<string | null>(null);

  const [paymentLoading, setPaymentLoading] = useState(false);

  const checkVerification = useCallback(async () => {
    if (!isStudent || !profile.instructorOwner) {
      setVerificationLoading(false);
      return;
    }

    setVerificationLoading(true);
    setVerificationError(null);

    try {
      const { data, errors } =
        await dataClient.models.RegistrationVerification.list({
          filter: {
            userOwner: {
              eq: profile.instructorOwner,
            },
            role: {
              eq: 'STUDENT',
            },
          },
        });

      if (errors?.length) {
        throw new Error(
          errors.map(item => item.message).join('; ')
        );
      }

      const verifiedRecord = data?.find(
        record =>
          record.isVerified === true &&
          record.role === 'STUDENT'
      );

      setIsVerified(Boolean(verifiedRecord));
    } catch (error) {
      console.error(
        'Student verification check failed:',
        error
      );

      setVerificationError(
        error instanceof Error
          ? error.message
          : 'Unable to check your verification status.'
      );
    } finally {
      setVerificationLoading(false);
    }
  }, [dataClient, isStudent, profile.instructorOwner]);

  useEffect(() => {
    void checkVerification();
  }, [checkVerification]);

  const handleStudentVerification = async () => {
    setPaymentLoading(true);

    try {
      const { data, errors } =
        await dataClient.mutations.initializePayment({
          purpose: 'STUDENT_REGISTRATION',
        });

      if (errors?.length) {
        throw new Error(
          errors.map(item => item.message).join('; ')
        );
      }

      if (!data?.authorizationUrl) {
        throw new Error(
          'Unable to generate your payment link. Please try again.'
        );
      }

      window.location.assign(data.authorizationUrl);
    } catch (error) {
      console.error(
        'Student verification payment error:',
        error
      );

      alert(
        error instanceof Error
          ? error.message
          : 'Unable to initiate verification payment.'
      );

      setPaymentLoading(false);
    }
  };

  return (
    <main className="dashboard-page">
      <section className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">
            {isStudent ? 'STUDENT WORKSPACE' : 'TUTOR WORKSPACE'}
          </span>

          <h1>
            Welcome back, {profile.fullName.split(' ')[0]}!
          </h1>

          <p>
            {isStudent
              ? 'Your learning journey continues here. Discover tutors and educational opportunities.'
              : 'Your teaching journey starts here. Build your professional profile and connect with learners.'}
          </p>
        </div>

        <div className="dashboard-role">
          {isStudent ? '🎓 Student' : '👨‍🏫 Tutor'}
        </div>
      </section>

      {isStudent ? (
        <>
          <section className="dashboard-section-heading">
            <h2>Student Registration Verification</h2>

            <p>
              Verify your student account to unlock course enrolment
              and other student learning opportunities.
            </p>
          </section>

          <section className="dashboard-card">
            {verificationLoading ? (
              <p>Checking your student verification status...</p>
            ) : verificationError ? (
              <>
                <h3>Unable to check verification</h3>

                <p>{verificationError}</p>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void checkVerification()}
                >
                  Retry Verification Check
                </button>
              </>
            ) : isVerified ? (
              <>
                <h3>✅ Student Account Verified</h3>

                <p>
                  Your student registration has been verified.
                  You can now enrol in available free and paid courses.
                </p>
              </>
            ) : (
              <>
                <h3>⚠️ Student Verification Required</h3>

                <p>
                  Your account has not completed student registration
                  verification. A one-time payment of ₦500 is required
                  to activate your student learning privileges.
                </p>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleStudentVerification}
                  disabled={paymentLoading}
                >
                  {paymentLoading
                    ? 'Preparing Payment...'
                    : 'Verify Student Account – ₦500'}
                </button>
              </>
            )}
          </section>

          <div className="dashboard-section-heading">
            <h2>Your learning overview</h2>

            <p>
              Explore the learning opportunities available on EduRelay.
            </p>
          </div>

          <div className="dashboard-grid">
            <article className="dashboard-card">
              <div className="dashboard-card-icon">👨‍🏫</div>

              <h3>Find a Tutor</h3>

              <p>
                Discover registered tutors, review their subjects
                and compare their teaching experience.
              </p>

              <button
                className="btn btn-primary"
                onClick={onBrowseTutors}
              >
                Browse Tutors
              </button>
            </article>

            <article className="dashboard-card">
              <div className="dashboard-card-icon">📚</div>

              <h3>Explore Courses</h3>

              <p>
                Discover educational courses and learning materials
                across different subjects.
              </p>

              <button
                className="btn btn-primary"
                onClick={onBrowseCourses}
              >
                Browse Courses
              </button>
            </article>

            <article className="dashboard-card">
              <div className="dashboard-card-icon">📅</div>

              <h3>My Bookings</h3>

              <p>
                View your lesson requests, check their status
                and manage your upcoming tutorial sessions.
              </p>

              <button
                className="btn btn-primary"
                onClick={onManageBookings}
              >
                Manage My Bookings
              </button>
            </article>
          </div>
        </>
      ) : (
        <>
          <div className="dashboard-section-heading">
            <h2>Your teaching overview</h2>

            <p>
              Manage your teaching presence and prepare to welcome students.
            </p>
          </div>

          <div className="dashboard-grid">
            <article className="dashboard-card">
              <div className="dashboard-card-icon">👨‍🏫</div>

              <h3>Teaching Profile</h3>

              <p>
                Create and maintain your professional teaching profile.
              </p>

              <span className="dashboard-status">
                Profile management below
              </span>
            </article>

            <article className="dashboard-card">
              <div className="dashboard-card-icon">📚</div>

              <h3>My Courses</h3>

              <p>
                Create and publish free or paid educational courses.
              </p>

              <span className="dashboard-status">
                Course management below
              </span>
            </article>

            <article className="dashboard-card">
              <div className="dashboard-card-icon">📅</div>

              <h3>Lesson Requests</h3>

              <p>
                Review incoming student requests and manage your
                teaching schedule.
              </p>

              <button
                className="btn btn-primary"
                onClick={onManageBookings}
              >
                Manage Lesson Requests
              </button>
            </article>
          </div>

          <TutorProfileForm fullName={profile.fullName} />

          {profile.instructorOwner ? (
            <CourseManagement
              instructorName={profile.fullName}
              instructorOwner={profile.instructorOwner}
            />
          ) : (
            <div className="courses-error" role="alert">
              Your authenticated tutor identity is being prepared.
              Please refresh your dashboard if this message persists.
            </div>
          )}

          <TutorFeedback />
        </>
      )}

      <section className="dashboard-profile">
        <div>
          <span className="dashboard-eyebrow">ACCOUNT INFORMATION</span>

          <h2>Your EduRelay profile</h2>
        </div>

        <div className="dashboard-profile-details">
          <div>
            <span>Full name</span>
            <strong>{profile.fullName}</strong>
          </div>

          <div>
            <span>Email address</span>
            <strong>{profile.email}</strong>
          </div>

          <div>
            <span>Account type</span>
            <strong>{isStudent ? 'Student' : 'Tutor'}</strong>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Dashboard;
