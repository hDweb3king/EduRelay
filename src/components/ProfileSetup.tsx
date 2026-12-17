
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import { fetchUserAttributes } from 'aws-amplify/auth';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

type AccountRole = 'STUDENT' | 'TUTOR';

interface ProfileDetails {
  fullName: string;
  email: string;
  role: AccountRole;
}

interface ProfileSetupProps {
  onComplete: (profile: ProfileDetails) => void;
}

function ProfileSetup({ onComplete }: ProfileSetupProps) {
  const client = useMemo(() => generateClient<Schema>(), []);
  const onCompleteRef = useRef(onComplete);

  const [status, setStatus] = useState<
    'loading' | 'ready' | 'saving' | 'error'
  >('loading');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AccountRole>('STUDENT');

  const [existingProfileId, setExistingProfileId] =
    useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const attributes = await fetchUserAttributes();

        const accountEmail = attributes.email?.trim().toLowerCase();
        const accountName = attributes.name?.trim() ?? '';

        if (!accountEmail) {
          throw new Error(
            'We could not retrieve your account email.',
          );
        }

        const { data: profiles, errors } =
          await client.models.UserProfile.list();

        if (errors?.length) {
          throw new Error(
            errors.map((item) => item.message).join('; '),
          );
        }

        const existingProfile = profiles?.find(
          (profile) =>
            profile.email?.trim().toLowerCase() === accountEmail,
        );

        if (!active) return;

        setEmail(accountEmail);
        setFullName(existingProfile?.fullName ?? accountName);

        if (existingProfile) {
          setExistingProfileId(existingProfile.id);
        }

        if (existingProfile?.role) {
          const savedRole: AccountRole = existingProfile.role;

          setRole(savedRole);

          onCompleteRef.current({
            fullName: existingProfile.fullName,
            email: accountEmail,
            role: savedRole,
          });

          return;
        }

        setStatus('ready');
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to load your profile.',
        );

        setStatus('error');
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [client]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    setStatus('saving');
    setErrorMessage('');

    try {
      const profileData = {
        fullName: fullName.trim(),
        email,
        role,
      };

      const result = existingProfileId
        ? await client.models.UserProfile.update({
            id: existingProfileId,
            ...profileData,
          })
        : await client.models.UserProfile.create(profileData);

      if (result.errors?.length) {
        throw new Error(
          result.errors.map((item) => item.message).join('; '),
        );
      }

      if (!result.data) {
        throw new Error('Your profile could not be saved.');
      }

      onCompleteRef.current({
        fullName: profileData.fullName,
        email,
        role,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
      );

      setStatus('ready');
    }
  }

  if (status === 'loading') {
    return (
      <div className="profile-setup">
        <div className="profile-loader">EduRelay</div>
        <h2>Preparing your account</h2>
        <p>Checking your profile information...</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="profile-setup">
        <div className="auth-brand">
          Edu<span>Relay</span>
        </div>

        <h2>We couldn't load your profile</h2>

        <p className="profile-error">{errorMessage}</p>

        <p>
          Check your connection and sign-in status before trying again.
        </p>
      </div>
    );
  }

  return (
    <div className="profile-setup">
      <div className="auth-brand">
        Edu<span>Relay</span>
      </div>

      <span className="profile-step-label">
        ACCOUNT SETUP
      </span>

      <h2>Tell us how you'll use EduRelay</h2>

      <p className="profile-description">
        Choose your account type so we can provide the right
        learning experience for you.
      </p>

      <form onSubmit={handleSubmit}>
        <label className="profile-field-label">
          Your full name
        </label>

        <input
          className="profile-input"
          type="text"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          placeholder="Enter your full name"
          required
        />

        <label className="profile-field-label">
          Account email
        </label>

        <input
          className="profile-input"
          type="email"
          value={email}
          disabled
        />

        <label className="profile-field-label">
          Select your account type
        </label>

        <div className="profile-role-grid">
          <button
            type="button"
            className={`profile-role-card ${
              role === 'STUDENT' ? 'selected' : ''
            }`}
            onClick={() => setRole('STUDENT')}
            aria-pressed={role === 'STUDENT'}
          >
            <span className="profile-role-icon">🎓</span>
            <strong>Student</strong>
            <small>
              Find tutors, book lessons and enrol in courses.
            </small>
          </button>

          <button
            type="button"
            className={`profile-role-card ${
              role === 'TUTOR' ? 'selected' : ''
            }`}
            onClick={() => setRole('TUTOR')}
            aria-pressed={role === 'TUTOR'}
          >
            <span className="profile-role-icon">👨‍🏫</span>
            <strong>Tutor</strong>
            <small>
              Share your knowledge, teach and publish courses.
            </small>
          </button>
        </div>

        {errorMessage && (
          <p className="profile-error">{errorMessage}</p>
        )}

        <button
          className="btn btn-primary profile-submit"
          type="submit"
          disabled={status === 'saving'}
        >
          {status === 'saving'
            ? 'Saving your profile...'
            : 'Save and Continue'}
        </button>
      </form>

      <p className="profile-note">
        Your account role will determine the features available
        on your EduRelay dashboard.
      </p>
    </div>
  );
}

export default ProfileSetup;
