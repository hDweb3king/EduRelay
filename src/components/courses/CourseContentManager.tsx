
import { useCallback, useEffect, useState } from 'react';

import type { Course } from '../../types/course';

import {
  getCourseModules,
  createCourseModule,
  deleteCourseModule,
  getModuleLessons,
  createCourseLesson,
  deleteCourseLesson,
} from '../../services/courseContentService';

type Modules = Awaited<ReturnType<typeof getCourseModules>>;
type Lessons = Awaited<ReturnType<typeof getModuleLessons>>;

interface CourseContentManagerProps {
  course: Course;
  instructorOwner: string;
  onBack: () => void;
}

function CourseContentManager({
  course,
  instructorOwner,
  onBack,
}: CourseContentManagerProps) {
  const [modules, setModules] = useState<Modules>([]);
  const [lessons, setLessons] = useState<Lessons>([]);
  const [selectedModule, setSelectedModule] = useState<string>('');

  const [moduleTitle, setModuleTitle] = useState('');
  const [moduleDescription, setModuleDescription] = useState('');

  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDescription, setLessonDescription] = useState('');
  const [lessonType, setLessonType] =
    useState<'TEXT' | 'VIDEO' | 'PDF' | 'LINK'>('TEXT');
  const [lessonContent, setLessonContent] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [isPreview, setIsPreview] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const loadModules = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await getCourseModules(course.id);
      setModules(result);

      if (result.length > 0) {
        const currentModuleExists = result.some(
          module => module.id === selectedModule
        );

        if (!currentModuleExists) {
          setSelectedModule(result[0].id);
        }
      } else {
        setSelectedModule('');
        setLessons([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load course modules.'
      );
    } finally {
      setLoading(false);
    }
  }, [course.id, selectedModule]);

  const loadLessons = useCallback(async () => {
    if (!selectedModule) {
      setLessons([]);
      return;
    }

    try {
      setError(null);
      const result = await getModuleLessons(selectedModule);
      setLessons(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load lessons.'
      );
    }
  }, [selectedModule]);

  useEffect(() => {
    void loadModules();
  }, [loadModules]);

  useEffect(() => {
    void loadLessons();
  }, [loadLessons]);

  async function handleCreateModule(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!moduleTitle.trim()) return;

    try {
      setSaving(true);
      setError(null);
      setMessage('');

      await createCourseModule({
        courseId: course.id,
        title: moduleTitle.trim(),
        description: moduleDescription.trim() || undefined,
        order: modules.length + 1,
        instructorOwner,
      });

      setModuleTitle('');
      setModuleDescription('');
      setMessage('Module created successfully.');

      await loadModules();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create module.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateLesson(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selectedModule || !lessonTitle.trim()) return;

    try {
      setSaving(true);
      setError(null);
      setMessage('');

      await createCourseLesson({
        courseId: course.id,
        moduleId: selectedModule,
        title: lessonTitle.trim(),
        description: lessonDescription.trim() || undefined,
        type: lessonType,
        content: lessonContent.trim() || undefined,
        resourceUrl: resourceUrl.trim() || undefined,
        durationMinutes: durationMinutes
          ? Number(durationMinutes)
          : undefined,
        order: lessons.length + 1,
        isPreview,
        instructorOwner,
      });

      setLessonTitle('');
      setLessonDescription('');
      setLessonContent('');
      setResourceUrl('');
      setDurationMinutes('');
      setIsPreview(false);

      setMessage('Lesson added successfully.');

      await loadLessons();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create lesson.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLesson(id: string) {
    if (!window.confirm('Are you sure you want to delete this lesson?')) {
      return;
    }

    try {
      setSaving(true);
      setError(null);

      await deleteCourseLesson(id);
      setMessage('Lesson deleted successfully.');

      await loadLessons();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not delete lesson.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteModule(id: string) {
    if (
      !window.confirm(
        'Delete this module and all its lessons? This cannot be undone.'
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const moduleLessons = await getModuleLessons(id);

      for (const lesson of moduleLessons) {
        await deleteCourseLesson(lesson.id);
      }

      await deleteCourseModule(id);

      setMessage('Module and its lessons deleted successfully.');

      await loadModules();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not delete module.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="course-content-manager">
      <button type="button" onClick={onBack}>
        ← Back to My Courses
      </button>

      <header>
        <h2>Manage Course Content</h2>
        <h3>{course.title}</h3>
        <p>Create modules and organize lessons for your students.</p>
      </header>

      {error && (
        <div className="courses-error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="courses-success" role="status">
          {message}
        </div>
      )}

      <div className="content-manager-layout">
        <div className="content-modules">
          <h3>Course Modules</h3>

          {loading ? (
            <p>Loading modules...</p>
          ) : modules.length === 0 ? (
            <p>No modules created yet.</p>
          ) : (
            modules.map(module => (
              <div
                key={module.id}
                className={`content-module ${
                  selectedModule === module.id ? 'active' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedModule(module.id)}
                >
                  <strong>{module.order}. {module.title}</strong>
                  <span>{module.description}</span>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDeleteModule(module.id)}
                >
                  Delete
                </button>
              </div>
            ))
          )}

          <form onSubmit={handleCreateModule} className="content-form">
            <h4>Add New Module</h4>

            <input
              type="text"
              placeholder="Module title"
              value={moduleTitle}
              onChange={event => setModuleTitle(event.target.value)}
              required
            />

            <textarea
              placeholder="Module description (optional)"
              value={moduleDescription}
              onChange={event => setModuleDescription(event.target.value)}
            />

            <button type="submit" disabled={saving}>
              {saving ? 'Please wait...' : 'Create Module'}
            </button>
          </form>
        </div>

        <div className="content-lessons">
          <h3>Module Lessons</h3>

          {!selectedModule ? (
            <p>Create or select a module to manage its lessons.</p>
          ) : (
            <>
              {lessons.length === 0 ? (
                <p>No lessons in this module yet.</p>
              ) : (
                <div className="content-lesson-list">
                  {lessons.map(lesson => (
                    <div className="content-lesson" key={lesson.id}>
                      <div>
                        <strong>{lesson.order}. {lesson.title}</strong>
                        <p>{lesson.type} lesson</p>
                        {lesson.isPreview && <span>Free Preview</span>}
                      </div>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDeleteLesson(lesson.id)}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleCreateLesson} className="content-form">
                <h4>Add New Lesson</h4>

                <input
                  type="text"
                  placeholder="Lesson title"
                  value={lessonTitle}
                  onChange={event => setLessonTitle(event.target.value)}
                  required
                />

                <textarea
                  placeholder="Lesson description"
                  value={lessonDescription}
                  onChange={event => setLessonDescription(event.target.value)}
                />

                <label>Lesson Type</label>
                <select
                  value={lessonType}
                  onChange={event =>
                    setLessonType(
                      event.target.value as 'TEXT' | 'VIDEO' | 'PDF' | 'LINK'
                    )
                  }
                >
                  <option value="TEXT">Written Lesson</option>
                  <option value="VIDEO">Video Lesson</option>
                  <option value="PDF">PDF Document</option>
                  <option value="LINK">External Link</option>
                </select>

                <textarea
                  placeholder="Lesson content or learning instructions"
                  value={lessonContent}
                  onChange={event => setLessonContent(event.target.value)}
                  rows={5}
                />

                <input
                  type="url"
                  placeholder="Resource URL (video, PDF or external link)"
                  value={resourceUrl}
                  onChange={event => setResourceUrl(event.target.value)}
                />

                <input
                  type="number"
                  min="1"
                  placeholder="Duration in minutes"
                  value={durationMinutes}
                  onChange={event => setDurationMinutes(event.target.value)}
                />

                <label>
                  <input
                    type="checkbox"
                    checked={isPreview}
                    onChange={event => setIsPreview(event.target.checked)}
                  />
                  Make this a free preview lesson
                </label>

                <button type="submit" disabled={saving}>
                  {saving ? 'Please wait...' : 'Add Lesson'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default CourseContentManager;
