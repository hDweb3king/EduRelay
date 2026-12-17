
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';

import { getCurrentUser } from 'aws-amplify/auth';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

type TeachingMode = 'ONLINE' | 'IN_PERSON' | 'BOTH';

interface TutorProfileFormProps {
  fullName: string;
}

function TutorProfileForm({ fullName: initialName }: TutorProfileFormProps) {
  const client = useMemo(() => generateClient<Schema>(), []);

  const [profileId, setProfileId] = useState<string | null>(null);

  const [fullName, setFullName] = useState(initialName);
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [subjects, setSubjects] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [hourlyRate, setHourlyRate] = useState('0');
  const [teachingMode, setTeachingMode] =
    useState<TeachingMode>('ONLINE');
  const [location, setLocation] = useState('');
  const [isAvailable, setIsAvailable] = useState(false);

  const [status, setStatus] = useState<
    'loading' | 'ready' | 'saving' | 'saved' | 'error'
  >('loading');

  const [errorMessage, setErrorMessage] = useState('');

  // Retrieve this tutor's existing profile, if one exists.
  useEffect(() => {
    let active = true;

    async function loadTutorProfile() {
      try {
        const user = await getCurrentUser();

        const { data: tutorProfiles, errors } =
          await client.models.TutorProfile.list({
            limit: 1000,
          });

        if (errors?.length) {
          throw new Error(
            errors.map((item) => item.message).join('; '),
          );
        }

        const existingProfile = tutorProfiles?.find((profile) => {
          const owner = profile.owner;

          return (
            owner === user.username ||
            owner === user.userId ||
            owner === `${user.userId}::${user.username}`
          );
        });

        if (!active) return;

        if (existingProfile) {
          setProfileId(existingProfile.id);
          setFullName(existingProfile.fullName);
          setHeadline(existingProfile.headline ?? '');
          setBio(existingProfile.bio ?? '');
          setSubjects(existingProfile.subjects?.join(', ') ?? '');
          setQualifications(
            existingProfile.qualifications?.join(', ') ?? '',
          );
          setExperienceYears(
            existingProfile.experienceYears?.toString() ?? '',
          );
          setHourlyRate(existingProfile.hourlyRate?.toString() ?? '0');

          setTeachingMode(
            existingProfile.teachingMode ?? 'ONLINE',
          );

          setLocation(existingProfile.location ?? '');
          setIsAvailable(existingProfile.isAvailable ?? false);
        }

        setStatus('ready');
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to load your tutor profile.',
        );

        setStatus('error');
      }
    }

    void loadTutorProfile();

    return () => {
      active = false;
    };
  }, [client]);

  // Save a new tutor profile or update the existing one.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const subjectList = subjects
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const qualificationList = qualifications
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const rate = Number(hourlyRate);
    const years = experienceYears.trim()
      ? Number(experienceYears)
      : undefined;

    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (subjectList.length === 0) {
      setErrorMessage('Please enter at least one teaching subject.');
      return;
    }

    if (!Number.isFinite(rate) || rate < 0) {
      setErrorMessage('Please enter a valid hourly rate.');
      return;
    }

    if (
      years !== undefined &&
      (!Number.isInteger(years) || years < 0)
    ) {
      setErrorMessage('Please enter a valid number of experience years.');
      return;
    }

    setStatus('saving');
    setErrorMessage('');

    try {
      const profileData = {
        fullName: fullName.trim(),
        headline: headline.trim() || undefined,
        bio: bio.trim() || undefined,
        subjects: subjectList,
        qualifications: qualificationList,
        experienceYears: years,
        hourlyRate: rate,
        currency: 'NGN',
        teachingMode,
        location: location.trim() || undefined,
        isAvailable,
      };

      const result = profileId
        ? await client.models.TutorProfile.update({
            id: profileId,
            ...profileData,
          })
        : await client.models.TutorProfile.create(profileData);

      if (result.errors?.length) {
        throw new Error(
          result.errors.map((item) => item.message).join('; '),
        );
      }

      if (!result.data) {
        throw new Error('Your tutor profile could not be saved.');
      }

      setProfileId(result.data.id);
      setStatus('saved');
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
      <section className="tutor-form-section">
        <h2>Loading your teaching profile</h2>
        <p>Checking your saved tutor information...</p>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section className="tutor-form-section">
        <h2>Unable to load your profile</h2>
        <p className="profile-error">{errorMessage}</p>
      </section>
    );
  }

  return (
    <section className="tutor-form-section">
      <div className="tutor-form-heading">
        <span className="dashboard-eyebrow">
          TUTOR PROFILE MANAGEMENT
        </span>

        <h2>
          {profileId
            ? 'Manage Your Teaching Profile'
            : 'Create Your Teaching Profile'}
        </h2>

        <p>
          Introduce yourself to learners and explain what you can teach.
        </p>
      </div>

      <form className="tutor-profile-form" onSubmit={handleSubmit}>
        <div className="tutor-form-grid">
          <div className="tutor-form-field">
            <label htmlFor="tutor-full-name">Full name</label>
            <input
              id="tutor-full-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              required
            />
          </div>

          <div className="tutor-form-field">
            <label htmlFor="tutor-headline">Professional headline</label>
            <input
              id="tutor-headline"
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
              placeholder="e.g. Experienced Mathematics Educator"
            />
          </div>
        </div>

        <div className="tutor-form-field">
          <label htmlFor="tutor-bio">About you</label>
          <textarea
            id="tutor-bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            rows={4}
            placeholder="Describe your teaching experience and approach."
          />
        </div>

        <div className="tutor-form-field">
          <label htmlFor="tutor-subjects">
            Subjects you teach
          </label>
          <input
            id="tutor-subjects"
            value={subjects}
            onChange={(event) => setSubjects(event.target.value)}
            placeholder="Mathematics, Physics, Economics"
            required
          />
          <small>Separate multiple subjects with commas.</small>
        </div>

        <div className="tutor-form-field">
          <label htmlFor="tutor-qualifications">
            Qualifications
          </label>
          <input
            id="tutor-qualifications"
            value={qualifications}
            onChange={(event) => setQualifications(event.target.value)}
            placeholder="B.Ed, NCE, Professional Certificate"
          />
          <small>Separate multiple qualifications with commas.</small>
        </div>

        <div className="tutor-form-grid">
          <div className="tutor-form-field">
            <label htmlFor="tutor-experience">
              Years of teaching experience
            </label>
            <input
              id="tutor-experience"
              type="number"
              min="0"
              step="1"
              value={experienceYears}
              onChange={(event) =>
                setExperienceYears(event.target.value)
              }
              placeholder="e.g. 3"
            />
          </div>

          <div className="tutor-form-field">
            <label htmlFor="tutor-rate">
              Hourly rate (NGN)
            </label>
            <input
              id="tutor-rate"
              type="number"
              min="0"
              step="100"
              value={hourlyRate}
              onChange={(event) => setHourlyRate(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="tutor-form-grid">
          <div className="tutor-form-field">
            <label htmlFor="tutor-mode">Teaching preference</label>
            <select
              id="tutor-mode"
              value={teachingMode}
              onChange={(event) =>
                setTeachingMode(event.target.value as TeachingMode)
              }
            >
              <option value="ONLINE">Online</option>
              <option value="IN_PERSON">Physical lessons</option>
              <option value="BOTH">Online and physical</option>
            </select>
          </div>

          <div className="tutor-form-field">
            <label htmlFor="tutor-location">
              Location
            </label>
            <input
              id="tutor-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="e.g. Ilorin, Kwara State"
            />
          </div>
        </div>

        <label className="tutor-availability">
          <input
            type="checkbox"
            checked={isAvailable}
            onChange={(event) => setIsAvailable(event.target.checked)}
          />

          <span>
            I am currently available to accept new students.
          </span>
        </label>

        {errorMessage && (
          <p className="profile-error">{errorMessage}</p>
        )}

        {status === 'saved' && (
          <p className="tutor-success-message">
            Your tutor profile has been saved successfully.
          </p>
        )}

        <button
          type="submit"
          className="btn btn-primary tutor-save-button"
          disabled={status === 'saving'}
        >
          {status === 'saving'
            ? 'Saving profile...'
            : profileId
              ? 'Update Teaching Profile'
              : 'Create Teaching Profile'}
        </button>
      </form>
    </section>
  );
}

export default TutorProfileForm;
