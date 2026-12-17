
import { useMemo, useState, type FormEvent } from 'react';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

type TutorProfile = Schema['TutorProfile']['type'];
type DeliveryMode = 'ONLINE' | 'IN_PERSON';

interface TutorBookingFormProps {
  tutor: TutorProfile;
  onClose: () => void;
  onBooked: () => void;
}

function toLocalDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function TutorBookingForm({
  tutor,
  onClose,
  onBooked,
}: TutorBookingFormProps) {
  const client = useMemo(() => generateClient<Schema>(), []);

  const subjects = useMemo(
    () =>
      (tutor.subjects ?? []).filter(
        (subject): subject is string =>
          typeof subject === 'string' && subject.trim().length > 0,
      ),
    [tutor.subjects],
  );

  const availableModes = useMemo<DeliveryMode[]>(() => {
    if (tutor.teachingMode === 'BOTH') {
      return ['ONLINE', 'IN_PERSON'];
    }

    if (tutor.teachingMode === 'ONLINE') {
      return ['ONLINE'];
    }

    if (tutor.teachingMode === 'IN_PERSON') {
      return ['IN_PERSON'];
    }

    return [];
  }, [tutor.teachingMode]);

  const [subject, setSubject] = useState(subjects[0] ?? '');

  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(
    availableModes[0] ?? 'ONLINE',
  );

  const [sessionStartsAt, setSessionStartsAt] = useState(() => {
    const date = new Date(Date.now() + 2 * 60 * 60 * 1000);
    date.setMinutes(0, 0, 0);
    return toLocalDateTime(date);
  });

  const [durationMinutes, setDurationMinutes] = useState('60');
  const [location, setLocation] = useState(tutor.location ?? '');
  const [studentMessage, setStudentMessage] = useState('');

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const minimumDateTime = toLocalDateTime(
    new Date(Date.now() + 60 * 60 * 1000),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setErrorMessage('');

    if (!subject) {
      setErrorMessage('Please select a lesson subject.');
      return;
    }

    if (!availableModes.includes(deliveryMode)) {
      setErrorMessage(
        'This tutor does not offer the selected teaching method.',
      );
      return;
    }

    const selectedDate = new Date(sessionStartsAt);

    if (
      !sessionStartsAt ||
      !Number.isFinite(selectedDate.getTime()) ||
      selectedDate.getTime() <= Date.now()
    ) {
      setErrorMessage('Please select a valid future lesson date and time.');
      return;
    }

    if (deliveryMode === 'IN_PERSON' && !location.trim()) {
      setErrorMessage('Please provide a location for your physical lesson.');
      return;
    }

    setSaving(true);

    try {
      const { data, errors } =
        await client.mutations.requestTutorBooking({
          tutorProfileId: tutor.id,
          subject,
          sessionStartsAt: selectedDate.toISOString(),
          durationMinutes: Number(durationMinutes),
          deliveryMode,
          location:
            deliveryMode === 'IN_PERSON'
              ? location.trim()
              : undefined,
          studentMessage: studentMessage.trim() || undefined,
        });

      if (errors?.length) {
        throw new Error(
          errors.map((item) => item.message).join('; '),
        );
      }

      if (!data) {
        throw new Error('Your lesson request could not be submitted.');
      }

      setSuccess(true);
      onBooked();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to submit your lesson request.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="booking-form">
      <div className="booking-form-heading">
        <div className="auth-brand">
          Edu<span>Relay</span>
        </div>

        <h2>Request a Tutorial</h2>

        <p>
          Send a lesson request to <strong>{tutor.fullName}</strong>.
          The tutor will review your request.
        </p>
      </div>

      {success ? (
        <div className="booking-success">
          <div className="booking-success-icon">✓</div>

          <h3>Lesson request submitted!</h3>

          <p>
            Your request has been sent to {tutor.fullName}.
            You can monitor its progress from your Student dashboard.
          </p>

          <button
            className="btn btn-primary"
            onClick={onClose}
          >
            Return to Marketplace
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="booking-fields">
          <div className="booking-field">
            <label htmlFor="booking-tutor">Selected tutor</label>

            <input
              id="booking-tutor"
              value={tutor.fullName}
              disabled
            />
          </div>

          <div className="booking-field">
            <label htmlFor="booking-subject">Lesson subject</label>

            <select
              id="booking-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              required
            >
              {subjects.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="booking-field">
            <label htmlFor="booking-mode">Teaching method</label>

            <select
              id="booking-mode"
              value={deliveryMode}
              onChange={(event) =>
                setDeliveryMode(event.target.value as DeliveryMode)
              }
              required
            >
              {availableModes.map((mode) => (
                <option key={mode} value={mode}>
                  {mode === 'ONLINE' ? 'Online lesson' : 'Physical lesson'}
                </option>
              ))}
            </select>

            {availableModes.length === 0 && (
              <small>This tutor has not configured a teaching method.</small>
            )}
          </div>

          <div className="booking-field">
            <label htmlFor="booking-date">
              Preferred lesson date and time
            </label>

            <input
              id="booking-date"
              type="datetime-local"
              min={minimumDateTime}
              value={sessionStartsAt}
              onChange={(event) => setSessionStartsAt(event.target.value)}
              required
            />
          </div>

          <div className="booking-field">
            <label htmlFor="booking-duration">Lesson duration</label>

            <select
              id="booking-duration"
              value={durationMinutes}
              onChange={(event) =>
                setDurationMinutes(event.target.value)
              }
            >
              <option value="30">30 minutes</option>
              <option value="60">1 hour</option>
              <option value="90">1 hour 30 minutes</option>
              <option value="120">2 hours</option>
            </select>
          </div>

          {deliveryMode === 'IN_PERSON' && (
            <div className="booking-field">
              <label htmlFor="booking-location">
                Physical lesson location
              </label>

              <input
                id="booking-location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Enter your preferred meeting location"
                required
              />
            </div>
          )}

          <div className="booking-field">
            <label htmlFor="booking-message">
              Message to tutor (optional)
            </label>

            <textarea
              id="booking-message"
              rows={4}
              value={studentMessage}
              onChange={(event) =>
                setStudentMessage(event.target.value)
              }
              placeholder="Tell the tutor what you need help with..."
            />
          </div>

          {errorMessage && (
            <p className="profile-error">{errorMessage}</p>
          )}

          <div className="booking-form-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                saving ||
                availableModes.length === 0 ||
                subjects.length === 0
              }
            >
              {saving ? 'Submitting request...' : 'Submit Lesson Request'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default TutorBookingForm;
