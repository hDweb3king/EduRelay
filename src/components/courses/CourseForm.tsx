
import { useState, type FormEvent } from 'react';

import type {
  Course,
  CourseInput,
  CourseLevel,
  CourseStatus,
} from '../../types/course';

interface CourseFormProps {
  instructorName: string;
  initialCourse?: Course;
  onSubmit: (input: CourseInput) => Promise<void>;
  onCancel?: () => void;
}

function CourseForm({
  instructorName,
  initialCourse,
  onSubmit,
  onCancel,
}: CourseFormProps) {
  const [title, setTitle] = useState(initialCourse?.title ?? '');
  const [description, setDescription] = useState(
    initialCourse?.description ?? ''
  );
  const [category, setCategory] = useState(
    initialCourse?.category ?? ''
  );
  const [subject, setSubject] = useState(
    initialCourse?.subject ?? ''
  );
  const [level, setLevel] = useState<CourseLevel | ''>(
    initialCourse?.level ?? ''
  );
  const [isFree, setIsFree] = useState(
    initialCourse?.isFree ?? false
  );
  const [price, setPrice] = useState(
    String(initialCourse?.price ?? '')
  );
  const [durationHours, setDurationHours] = useState(
    String(initialCourse?.durationHours ?? '')
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(
    initialCourse?.thumbnailUrl ?? ''
  );
  const [outcomes, setOutcomes] = useState(
    initialCourse?.learningOutcomes?.join('\n') ?? ''
  );
  const [status, setStatus] = useState<CourseStatus>(
    initialCourse?.status ?? 'DRAFT'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!title.trim() || !description.trim()) {
      setError('Course title and description are required.');
      return;
    }

    if (!isFree && (!price || Number(price) < 0 || !Number.isFinite(Number(price)))) {
      setError('Enter a valid course price.');
      return;
    }

    if (durationHours && (!Number.isFinite(Number(durationHours)) || Number(durationHours) <= 0)) {
      setError('Course duration must be greater than zero.');
      return;
    }

    const input: CourseInput = {
      title: title.trim(),
      description: description.trim(),
      category: category.trim() || null,
      subject: subject.trim() || null,
      level: level || null,
      price: isFree ? 0 : Number(price),
      currency: 'NGN',
      isFree,
      durationHours: durationHours ? Number(durationHours) : null,
      thumbnailUrl: thumbnailUrl.trim() || null,
      learningOutcomes: outcomes
        .split('\n')
        .map(item => item.trim())
        .filter(Boolean),
      status,
      instructorName,
    };

    setSaving(true);

    try {
      await onSubmit(input);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save this course.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="course-form" onSubmit={handleSubmit}>
      <div className="course-form-header">
        <h2>{initialCourse ? 'Edit Course' : 'Create New Course'}</h2>
        <p>Provide the details learners need to understand your course.</p>
      </div>

      {error && (
        <div className="course-form-error" role="alert">
          {error}
        </div>
      )}

      <label>
        Course Title *
        <input
          value={title}
          onChange={event => setTitle(event.target.value)}
          placeholder="e.g. Introduction to Cloud Computing"
          required
        />
      </label>

      <label>
        Course Description *
        <textarea
          value={description}
          onChange={event => setDescription(event.target.value)}
          placeholder="Describe what students will learn..."
          rows={5}
          required
        />
      </label>

      <div className="course-form-grid">
        <label>
          Category
          <input
            value={category}
            onChange={event => setCategory(event.target.value)}
            placeholder="e.g. Technology"
          />
        </label>

        <label>
          Subject
          <input
            value={subject}
            onChange={event => setSubject(event.target.value)}
            placeholder="e.g. Cloud Computing"
          />
        </label>
      </div>

      <div className="course-form-grid">
        <label>
          Difficulty Level
          <select
            value={level}
            onChange={event =>
              setLevel(event.target.value as CourseLevel | '')
            }
          >
            <option value="">Select level</option>
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>
        </label>

        <label>
          Duration (hours)
          <input
            type="number"
            min="0.5"
            step="0.5"
            value={durationHours}
            onChange={event => setDurationHours(event.target.value)}
            placeholder="e.g. 12"
          />
        </label>
      </div>

      <label className="course-free-toggle">
        <input
          type="checkbox"
          checked={isFree}
          onChange={event => setIsFree(event.target.checked)}
        />
        This is a free course
      </label>

      {!isFree && (
        <label>
          Course Price (₦)
          <input
            type="number"
            min="0"
            step="100"
            value={price}
            onChange={event => setPrice(event.target.value)}
            placeholder="e.g. 15000"
            required
          />
        </label>
      )}

      <label>
        Course Thumbnail URL
        <input
          type="url"
          value={thumbnailUrl}
          onChange={event => setThumbnailUrl(event.target.value)}
          placeholder="https://example.com/course-image.jpg"
        />
      </label>

      <label>
        Learning Outcomes
        <textarea
          value={outcomes}
          onChange={event => setOutcomes(event.target.value)}
          placeholder="Enter one learning outcome per line"
          rows={4}
        />
      </label>

      <label>
        Publication Status
        <select
          value={status}
          onChange={event =>
            setStatus(event.target.value as CourseStatus)
          }
        >
          <option value="DRAFT">Save as Draft</option>
          <option value="PUBLISHED">Publish Course</option>
        </select>
      </label>

      <div className="course-form-actions">
        {onCancel && (
          <button
            type="button"
            className="course-cancel-button"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>
        )}

        <button type="submit" disabled={saving}>
          {saving
            ? 'Saving...'
            : initialCourse
              ? 'Update Course'
              : 'Create Course'}
        </button>
      </div>
    </form>
  );
}

export default CourseForm;
