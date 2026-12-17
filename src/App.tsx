
import BookingManagement from './components/BookingManagement';
import PaymentCallback from './components/PaymentCallback';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';

import { Authenticator } from '@aws-amplify/ui-react';

import {
  fetchUserAttributes,
  getCurrentUser,
  signOut as amplifySignOut,
} from 'aws-amplify/auth';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../amplify/data/resource';

import ProfileSetup from './components/ProfileSetup';
import Dashboard, {
  type AccountProfile,
} from './components/Dashboard';
import TutorMarketplace from './components/TutorMarketplace';

import CourseMarketplace from './components/courses/CourseMarketplace';
import CourseDetails from './components/courses/CourseDetails';
import CourseEnrollment from './components/courses/CourseEnrollment';
import { useCourses } from './hooks/useCourses';
import type { Course } from './types/course';

import '@aws-amplify/ui-react/styles.css';
import './App.css';

const authFormFields = {
  signUp: {
    name: {
      order: 1,
      label: 'Full name',
      placeholder: 'Enter your full name',
      isRequired: true,
    },
    email: {
      order: 2,
      label: 'Email address',
      placeholder: 'Enter your email address',
      isRequired: true,
    },
    password: {
      order: 3,
      label: 'Password',
    },
    confirm_password: {
      order: 4,
      label: 'Confirm password',
    },
  },
};

type ActiveView =
  | 'home'
  | 'dashboard'
  | 'tutors'
  | 'bookings'
  | 'courses'
  | 'payment-callback';

/**
 * Builds the custom Amplify owner value from the authenticated
 * Cognito identity.
 */
function getInstructorOwnerIdentity(user: {
  userId: string;
  username: string;
}): string {
  return `${user.userId}::${user.username}`;
}

/**
 * Student course browsing and enrolment page.
 */
function StudentCoursesView({
  onBack,
}: {
  onBack: () => void;
}) {
  const {
    courses,
    loading,
    error,
  } = useCourses({
    view: 'STUDENT',
  });

  const dataClient = useMemo(
    () => generateClient<Schema>(),
    []
  );

  const [selectedCourse, setSelectedCourse] =
    useState<Course | null>(null);

  const [enrollingCourse, setEnrollingCourse] =
    useState<Course | null>(null);

  /**
   * Handles free-course enrolment and paid-course checkout.
   */
  const handleEnrollment = async (course: Course) => {
    try {
      if (course.isFree) {
        const { data, errors } =
          await dataClient.mutations.enrollFreeCourse({
            courseId: course.id,
          });

        if (errors?.length) {
          throw new Error(
            errors.map(item => item.message).join('; ')
          );
        }

        if (!data) {
          throw new Error(
            'Free-course enrolment could not be completed. Please try again.'
          );
        }

        setEnrollingCourse(null);
        setSelectedCourse(null);

        alert('You have successfully enrolled in this free course!');
        return;
      }

      const { data, errors } =
        await dataClient.mutations.initializePayment({
          purpose: 'COURSE_PURCHASE',
          courseId: course.id,
        });

      if (errors?.length) {
        throw new Error(
          errors.map(item => item.message).join('; ')
        );
      }

      if (!data?.authorizationUrl) {
        throw new Error(
          'Paystack did not return a checkout URL. Please try again.'
        );
      }

      window.location.assign(data.authorizationUrl);
    } catch (error) {
      console.error('Course enrolment error:', error);

      alert(
        error instanceof Error
          ? error.message
          : 'Unable to enrol in this course. Please try again.'
      );
    }
  };

  // Display the enrolment confirmation page.
  if (enrollingCourse) {
    return (
      <main className="dashboard-page">
        <CourseEnrollment
          course={enrollingCourse}
          onCancel={() => setEnrollingCourse(null)}
          onConfirm={handleEnrollment}
        />
      </main>
    );
  }

  // Display the selected course details.
  if (selectedCourse) {
    return (
      <CourseDetails
        course={selectedCourse}
        onBack={() => setSelectedCourse(null)}
        onEnroll={course => {
          setEnrollingCourse(course);
        }}
      />
    );
  }

  return (
    <main className="dashboard-page">
      <button
        type="button"
        className="btn btn-outline"
        onClick={onBack}
      >
        ← Back to Dashboard
      </button>

      <CourseMarketplace
        courses={courses}
        loading={loading}
        error={error}
        onViewCourse={setSelectedCourse}
      />
    </main>
  );
}

function App() {
  const dataClient = useMemo(
    () => generateClient<Schema>(),
    []
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');

  // Authentication modal state.
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] =
    useState<'signIn' | 'signUp'>('signIn');

  const [signedInUser, setSignedInUser] =
    useState<string | null>(null);

  const [accountProfile, setAccountProfile] =
    useState<AccountProfile | null>(null);

  const [, setProfileSetupRequired] = useState(false);
  const [profileSetupOpen, setProfileSetupOpen] = useState(false);

  // Detect a return from Paystack.
  const [activeView, setActiveView] =
    useState<ActiveView>(() => {
      const params = new URLSearchParams(
        window.location.search
      );

      return params.get('payment') === 'callback'
        ? 'payment-callback'
        : 'home';
    });

  const [pendingScrollTarget, setPendingScrollTarget] =
    useState<string | null>(null);

  // Restore an existing login and retrieve the saved EduRelay profile.
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const user = await getCurrentUser();

        if (!active) return;

        setSignedInUser(user.username);

        const attributes = await fetchUserAttributes();
        const accountEmail = attributes.email?.trim().toLowerCase();

        if (!accountEmail) {
          throw new Error('The account email could not be retrieved.');
        }

        const { data: profiles, errors } =
          await dataClient.models.UserProfile.list();

        if (errors?.length) {
          throw new Error(
            errors.map(item => item.message).join('; ')
          );
        }

        const existingProfile = profiles?.find(
          profile =>
            profile.email?.trim().toLowerCase() === accountEmail
        );

        if (!active) return;

        if (
          existingProfile &&
          (existingProfile.role === 'STUDENT' ||
            existingProfile.role === 'TUTOR')
        ) {
          setAccountProfile({
            fullName: existingProfile.fullName,
            email: accountEmail,
            role: existingProfile.role,
            instructorOwner: getInstructorOwnerIdentity(user),
          });

          setProfileSetupRequired(false);
        } else {
          setProfileSetupRequired(true);
          setProfileSetupOpen(true);
        }
      } catch (error) {
        if (!active) return;

        console.error(
          'Unable to restore EduRelay profile:',
          error
        );

        try {
          const user = await getCurrentUser();

          if (active) {
            setSignedInUser(user.username);
            setProfileSetupRequired(true);
            setProfileSetupOpen(true);
          }
        } catch {
          if (active) {
            setSignedInUser(null);
            setAccountProfile(null);
          }
        }
      }
    }

    void restoreSession();

    return () => {
      active = false;
    };
  }, [dataClient]);

  // Scroll to a homepage section when returning from another view.
  useEffect(() => {
    if (activeView !== 'home' || !pendingScrollTarget) return;

    document.getElementById(pendingScrollTarget)?.scrollIntoView({
      behavior: 'smooth',
    });

    setPendingScrollTarget(null);
  }, [activeView, pendingScrollTarget]);

  const openAuth = (mode: 'signIn' | 'signUp') => {
    setAuthMode(mode);
    setAuthOpen(true);
    setMenuOpen(false);
  };

  // Complete authentication and retrieve the actual Cognito identity.
  const finishAuthentication = useCallback(
    async (username: string, profile: AccountProfile) => {
      const user = await getCurrentUser();

      setSignedInUser(username);

      setAccountProfile({
        ...profile,
        instructorOwner: getInstructorOwnerIdentity(user),
      });

      setProfileSetupRequired(false);
      setProfileSetupOpen(false);
      setAuthOpen(false);
      setActiveView('dashboard');
    },
    []
  );

  // Complete profile setup for returning users.
  const finishProfileSetup = useCallback(
    async (profile: AccountProfile) => {
      const user = await getCurrentUser();

      setSignedInUser(user.username);

      setAccountProfile({
        ...profile,
        instructorOwner: getInstructorOwnerIdentity(user),
      });

      setProfileSetupRequired(false);
      setProfileSetupOpen(false);
      setActiveView('dashboard');
    },
    []
  );

  const handleSignOut = async () => {
    try {
      await amplifySignOut();

      setSignedInUser(null);
      setAccountProfile(null);
      setProfileSetupRequired(false);
      setProfileSetupOpen(false);
      setAuthOpen(false);
      setActiveView('home');
      setMenuOpen(false);
    } catch (error) {
      console.error('Sign-out error:', error);
      alert('Unable to sign out. Please try again.');
    }
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (search.trim()) {
      alert(`Searching EduRelay for: ${search}`);
    }
  };

  const goToHomeSection = (sectionId: string) => {
    setPendingScrollTarget(sectionId);
    setActiveView('home');
    setMenuOpen(false);
  };

  const features = [
    {
      icon: '🎓',
      title: 'Find Expert Tutors',
      description:
        'Discover experienced tutors across different subjects and connect with the right learning partner.',
    },
    {
      icon: '📚',
      title: 'Explore Courses',
      description:
        'Access quality learning materials, practical courses and educational resources at your convenience.',
    },
    {
      icon: '📅',
      title: 'Book Learning Sessions',
      description:
        'Schedule online or physical tutorials that fit your timetable and learning preferences.',
    },
  ];

  const sampleTutors = [
    {
      name: 'Mathematics Tutor',
      subject: 'Mathematics & Further Mathematics',
      mode: 'Online and Physical',
      icon: '📐',
    },
    {
      name: 'Science Tutor',
      subject: 'Physics, Chemistry & Biology',
      mode: 'Online and Physical',
      icon: '🔬',
    },
    {
      name: 'Business Tutor',
      subject: 'Business Studies & Economics',
      mode: 'Online and Physical',
      icon: '📊',
    },
  ];

  const sampleCourses = [
    {
      title: 'Introduction to Mathematics',
      category: 'Mathematics',
      price: 'Free',
      icon: '📘',
    },
    {
      title: 'Business Management Essentials',
      category: 'Business Education',
      price: 'Paid course',
      icon: '💼',
    },
    {
      title: 'Digital Skills and Technology',
      category: 'Technology',
      price: 'Free',
      icon: '💻',
    },
  ];

  return (
    <div className="app">
      {/* Main navigation */}
      <header className="navbar">
        <a
          href="/"
          className="logo"
          onClick={() => setActiveView('home')}
        >
          Edu<span>Relay</span>
        </a>

        <nav className="nav-links">
          <a href="/" onClick={() => setActiveView('home')}>
            Home
          </a>

          <a
            href="#tutors"
            onClick={() => setActiveView('home')}
          >
            Find Tutors
          </a>

          <a
            href="#courses"
            onClick={() => setActiveView('home')}
          >
            Courses
          </a>

          <a
            href="#about"
            onClick={() => setActiveView('home')}
          >
            About Us
          </a>
        </nav>

        <div className="nav-actions">
          {accountProfile ? (
            <>
              <span className="account-greeting">
                {accountProfile.role === 'STUDENT'
                  ? 'Student'
                  : 'Tutor'}
              </span>

              <button
                className="btn btn-outline"
                onClick={() => {
                  setActiveView(
                    activeView === 'dashboard'
                      ? 'home'
                      : 'dashboard'
                  );
                  setMenuOpen(false);
                }}
              >
                {activeView === 'dashboard' ? 'Home' : 'Dashboard'}
              </button>

              <button
                className="btn btn-primary"
                onClick={handleSignOut}
              >
                Sign Out
              </button>
            </>
          ) : signedInUser ? (
            <>
              <button
                className="btn btn-gold"
                onClick={() => setProfileSetupOpen(true)}
              >
                Complete Profile
              </button>

              <button
                className="btn btn-outline"
                onClick={handleSignOut}
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <button
                className="btn btn-outline"
                onClick={() => openAuth('signIn')}
              >
                Log In
              </button>

              <button
                className="btn btn-primary"
                onClick={() => openAuth('signUp')}
              >
                Get Started
              </button>
            </>
          )}
        </div>

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
        >
          ☰
        </button>

        {menuOpen && (
          <nav className="mobile-menu">
            <a
              href="/"
              onClick={() => {
                setActiveView('home');
                setMenuOpen(false);
              }}
            >
              Home
            </a>

            <a
              href="#tutors"
              onClick={() => goToHomeSection('tutors')}
            >
              Find Tutors
            </a>

            <a
              href="#courses"
              onClick={() => goToHomeSection('courses')}
            >
              Courses
            </a>

            <a
              href="#about"
              onClick={() => goToHomeSection('about')}
            >
              About Us
            </a>

            {accountProfile ? (
              <>
                <button
                  className="btn btn-outline"
                  onClick={() => {
                    setActiveView('dashboard');
                    setMenuOpen(false);
                  }}
                >
                  Dashboard
                </button>

                <button
                  className="btn btn-primary"
                  onClick={handleSignOut}
                >
                  Sign Out
                </button>
              </>
            ) : signedInUser ? (
              <button
                className="btn btn-gold"
                onClick={() => {
                  setProfileSetupOpen(true);
                  setMenuOpen(false);
                }}
              >
                Complete Profile
              </button>
            ) : (
              <>
                <button
                  className="btn btn-outline"
                  onClick={() => openAuth('signIn')}
                >
                  Log In
                </button>

                <button
                  className="btn btn-primary"
                  onClick={() => openAuth('signUp')}
                >
                  Get Started
                </button>
              </>
            )}
          </nav>
        )}
      </header>

      {/* Application views */}
      {activeView === 'payment-callback' ? (
        <PaymentCallback
          onContinue={() => {
            window.history.replaceState(
              {},
              document.title,
              window.location.pathname
            );

            setActiveView(
              accountProfile ? 'dashboard' : 'home'
            );
          }}
        />
      ) : activeView === 'bookings' && accountProfile ? (
        <BookingManagement
          profile={accountProfile}
          onBack={() => setActiveView('dashboard')}
        />
      ) : activeView === 'tutors' &&
        accountProfile?.role === 'STUDENT' ? (
        <TutorMarketplace
          onBack={() => setActiveView('dashboard')}
        />
      ) : activeView === 'courses' &&
        accountProfile?.role === 'STUDENT' ? (
        <StudentCoursesView
          onBack={() => setActiveView('dashboard')}
        />
      ) : activeView === 'dashboard' && accountProfile ? (
        <Dashboard
          profile={accountProfile}
          onBrowseTutors={() => setActiveView('tutors')}
          onManageBookings={() => setActiveView('bookings')}
          onBrowseCourses={() => setActiveView('courses')}
        />
      ) : (
        <main>
          {/* Hero */}
          <section className="hero">
            <div className="hero-content">
              <span className="hero-tag">
                YOUR LEARNING JOURNEY STARTS HERE
              </span>

              <h1>
                Learn Smarter.
                <br />
                Connect Better.
                <br />
                <span>Achieve More.</span>
              </h1>

              <p className="hero-description">
                Discover expert tutors, explore valuable courses and
                book personalised learning sessions. EduRelay connects
                learners with the knowledge and people they need to succeed.
              </p>

              <div className="hero-buttons">
                <a href="#courses" className="btn btn-primary">
                  Explore Courses →
                </a>

                <button
                  className="btn btn-outline"
                  onClick={() => openAuth('signUp')}
                >
                  Become a Tutor
                </button>
              </div>
            </div>

            <div className="hero-visual">
              <div>
                <h2>Welcome to EduRelay</h2>
                <p>
                  Connecting learners.
                  <br />
                  Empowering tutors.
                  <br />
                  Transforming education.
                </p>
              </div>
            </div>
          </section>

          {/* Search */}
          <section className="search-section">
            <form className="search-box" onSubmit={handleSearch}>
              <input
                type="search"
                placeholder="What would you like to learn?"
                value={search}
                onChange={event => setSearch(event.target.value)}
                aria-label="Search learning opportunities"
              />

              <button className="btn btn-primary" type="submit">
                Search
              </button>
            </form>
          </section>

          {/* Features */}
          <section className="features" id="about">
            <div className="section-heading">
              <h2>Everything You Need to Learn and Grow</h2>
              <p>
                One platform bringing learners, tutors and educational
                opportunities together.
              </p>
            </div>

            <div className="feature-grid">
              {features.map(feature => (
                <article
                  className="feature-card"
                  key={feature.title}
                >
                  <div className="feature-icon">
                    {feature.icon}
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </article>
              ))}
            </div>
          </section>

          {/* Homepage tutor introduction */}
          <section className="marketplace-section" id="tutors">
            <div className="section-heading">
              <span className="hero-tag">MEET OUR EDUCATORS</span>
              <h2>Learn From Experienced Tutors</h2>
              <p>
                Sign in to discover actual tutor profiles registered on EduRelay.
              </p>
            </div>

            <div className="marketplace-grid">
              {sampleTutors.map(tutor => (
                <article
                  className="market-card"
                  key={tutor.name}
                >
                  <div className="market-icon">{tutor.icon}</div>
                  <h3>{tutor.name}</h3>
                  <p>{tutor.subject}</p>
                  <span className="market-label">
                    {tutor.mode}
                  </span>

                  <button
                    className="btn btn-primary"
                    onClick={() =>
                      accountProfile?.role === 'STUDENT'
                        ? setActiveView('tutors')
                        : accountProfile
                          ? setActiveView('dashboard')
                          : openAuth('signIn')
                    }
                  >
                    {accountProfile?.role === 'STUDENT'
                      ? 'Browse Live Tutors'
                      : accountProfile?.role === 'TUTOR'
                        ? 'Open Dashboard'
                        : 'Sign In to Explore'}
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* Homepage course introduction */}
          <section
            className="marketplace-section courses-section"
            id="courses"
          >
            <div className="section-heading">
              <span className="hero-tag">
                EXPAND YOUR KNOWLEDGE
              </span>
              <h2>Explore Learning Opportunities</h2>
              <p>
                Discover courses designed to help you develop valuable
                knowledge and skills.
              </p>
            </div>

            <div className="marketplace-grid">
              {sampleCourses.map(course => (
                <article
                  className="market-card"
                  key={course.title}
                >
                  <div className="market-icon">{course.icon}</div>
                  <span className="market-label">
                    {course.category}
                  </span>
                  <h3>{course.title}</h3>
                  <p>
                    Learn at your pace with structured educational content.
                  </p>

                  <div className="course-bottom">
                    <strong>{course.price}</strong>

                    <button
                      className="btn btn-primary"
                      onClick={() =>
                        accountProfile?.role === 'STUDENT'
                          ? setActiveView('courses')
                          : openAuth('signIn')
                      }
                    >
                      View Courses
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* How EduRelay works */}
          <section className="how-section">
            <div className="section-heading">
              <span className="hero-tag">
                SIMPLE LEARNING PROCESS
              </span>
              <h2>How EduRelay Works</h2>
              <p>
                Getting started with your learning journey is simple.
              </p>
            </div>

            <div className="steps-grid">
              <article className="step-card">
                <span>01</span>
                <h3>Create an Account</h3>
                <p>
                  Register as a learner or tutor and set up your profile.
                </p>
              </article>

              <article className="step-card">
                <span>02</span>
                <h3>Discover Opportunities</h3>
                <p>
                  Find tutors, explore courses and choose your preferred
                  learning method.
                </p>
              </article>

              <article className="step-card">
                <span>03</span>
                <h3>Start Learning</h3>
                <p>
                  Book tutorials, enrol in courses and develop your knowledge.
                </p>
              </article>
            </div>
          </section>
        </main>
      )}

      {/* Footer */}
      <footer className="footer">
        <p>
          © {new Date().getFullYear()} EduRelay. All rights reserved.
        </p>
        <p>
          Connecting learners. Empowering tutors. Transforming education.
        </p>
      </footer>

      {/* Authentication */}
      {authOpen && (
        <div
          className="auth-overlay"
          onClick={() => setAuthOpen(false)}
        >
          <div
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-label="EduRelay account access"
            onClick={event => event.stopPropagation()}
          >
            <button
              className="auth-close"
              onClick={() => setAuthOpen(false)}
              aria-label="Close authentication"
            >
              ×
            </button>

            <div className="auth-brand">
              Edu<span>Relay</span>
            </div>

            <p className="auth-intro">
              Sign in or create an account to continue your learning journey.
            </p>

            <Authenticator
              initialState={authMode}
              loginMechanisms={['email']}
              signUpAttributes={['name']}
              formFields={authFormFields}
            >
              {({ user }) =>
                user ? (
                  <ProfileSetup
                    onComplete={profile =>
                      finishAuthentication(user.username, profile)
                    }
                  />
                ) : (
                  <div className="auth-intro">
                    Preparing your account...
                  </div>
                )
              }
            </Authenticator>
          </div>
        </div>
      )}

      {/* Profile setup for returning users */}
      {profileSetupOpen && (
        <div className="auth-overlay">
          <div
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Complete your EduRelay profile"
          >
            <button
              className="auth-close"
              onClick={() => setProfileSetupOpen(false)}
              aria-label="Close profile setup"
            >
              ×
            </button>

            <ProfileSetup onComplete={finishProfileSetup} />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
