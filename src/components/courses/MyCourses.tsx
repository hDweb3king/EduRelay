
import { useState } from 'react';

import type { Course } from '../../types/course';
import CourseCard from './CourseCard';

interface MyCoursesProps {
  courses: Course[];
  loading: boolean;
  error: string | null;
  onCreate: () => void;
  onEdit: (course: Course) => void;
  onManageContent: (course: Course) => void;
  onPublish: (id: string) => Promise<unknown>;
  onArchive: (id: string) => Promise<unknown>;
}

function MyCourses({
  courses,
  loading,
  error,
  onCreate,
  onEdit,
  onManageContent,
  onPublish,
  onArchive,
}: MyCoursesProps) {
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredCourses =
    activeFilter === 'ALL'
      ? courses
      : courses.filter(course => course.status === activeFilter);

  async function handleAction(
    id: string,
    action: () => Promise<unknown>
  ) {
    setBusyId(id);

    try {
      await action();
    } catch (err) {
      console.error('Course action failed:', err);
    } finally {
      setBusyId(null);
    }
  }

  const draftCount = courses.filter(
    course => course.status === 'DRAFT'
  ).length;

  const publishedCount = courses.filter(
    course => course.status === 'PUBLISHED'
  ).length;

  const archivedCount = courses.filter(
    course => course.status === 'ARCHIVED'
  ).length;

  if (loading) {
    return (
      <section className="my-courses">
        <div className="courses-loading">
          <span className="courses-loading-spinner" />
          <p>Loading your courses...</p>
        </div>
      </section>
    );
  }

  return (
    <section className="my-courses">

      {/* Dashboard Header */}
      <div className="my-courses-header">
        <div className="my-courses-heading">
          <span className="my-courses-eyebrow">
            TUTOR WORKSPACE
          </span>

          <h2>My Courses</h2>

          <p>
            Create, organize and manage your learning content
            from one place.
          </p>
        </div>

        <button
          type="button"
          className="create-course-button"
          onClick={onCreate}
        >
          <span>+</span>
          Create New Course
        </button>
      </div>

      {/* Course Statistics */}
      <div className="course-statistics">

        <div className="course-stat-card total">
          <div className="course-stat-icon">▤</div>
          <div>
            <span>Total Courses</span>
            <strong>{courses.length}</strong>
            <small>All your courses</small>
          </div>
        </div>

        <div className="course-stat-card published">
          <div className="course-stat-icon">✓</div>
          <div>
            <span>Published</span>
            <strong>{publishedCount}</strong>
            <small>Available to students</small>
          </div>
        </div>

        <div className="course-stat-card drafts">
          <div className="course-stat-icon">✎</div>
          <div>
            <span>Drafts</span>
            <strong>{draftCount}</strong>
            <small>Still in progress</small>
          </div>
        </div>

        <div className="course-stat-card archived">
          <div className="course-stat-icon">▣</div>
          <div>
            <span>Archived</span>
            <strong>{archivedCount}</strong>
            <small>Not currently published</small>
          </div>
        </div>

      </div>

      {/* Course Toolbar */}
      <div className="courses-toolbar">
        <div>
          <h3>Your Learning Content</h3>
          <p>Manage and track your course collection.</p>
        </div>

        <div className="course-filters">
          {['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED'].map(filter => (
            <button
              key={filter}
              type="button"
              className={
                activeFilter === filter ? 'active' : ''
              }
              onClick={() => setActiveFilter(filter)}
            >
              {filter === 'ALL'
                ? 'All Courses'
                : filter.charAt(0) +
                  filter.slice(1).toLowerCase()}

              {filter === 'ALL' && (
                <span>{courses.length}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="courses-error" role="alert">
          {error}
        </div>
      )}

      {/* Course Collection */}
      {filteredCourses.length === 0 ? (
        <div className="courses-empty">
          <div className="courses-empty-icon">▤</div>

          <h3>
            {activeFilter === 'ALL'
              ? 'Start creating your first course'
              : 'No courses in this category'}
          </h3>

          <p>
            {activeFilter === 'ALL'
              ? 'Share your knowledge with students. Create your first course and start building your learning content.'
              : `You currently have no ${activeFilter.toLowerCase()} courses.`}
          </p>

          {activeFilter === 'ALL' && (
            <button
              type="button"
              className="create-course-button"
              onClick={onCreate}
            >
              + Create Your First Course
            </button>
          )}
        </div>
      ) : (
        <div className="courses-grid">
          {filteredCourses.map(course => (
            <article
              className="managed-course"
              key={course.id}
            >
              <div className="managed-course-content">
                <CourseCard
                  course={course}
                  onEdit={onEdit}
                  showEdit
                />
              </div>

              {/* Course Management Actions */}
              <div className="managed-course-actions">

                <button
                  type="button"
                  className="manage-content-button"
                  onClick={() => onManageContent(course)}
                >
                  <span>▤</span>
                  Manage Content
                </button>

                {course.status === 'DRAFT' && (
                  <button
                    type="button"
                    className="publish-course-button"
                    disabled={busyId === course.id}
                    onClick={() =>
                      void handleAction(course.id, () =>
                        onPublish(course.id)
                      )
                    }
                  >
                    {busyId === course.id
                      ? 'Please wait...'
                      : 'Publish Course'}
                  </button>
                )}

                {course.status === 'PUBLISHED' && (
                  <button
                    type="button"
                    className="archive-course-button"
                    disabled={busyId === course.id}
                    onClick={() =>
                      void handleAction(course.id, () =>
                        onArchive(course.id)
                      )
                    }
                  >
                    {busyId === course.id
                      ? 'Please wait...'
                      : 'Archive Course'}
                  </button>
                )}

                {course.status === 'ARCHIVED' && (
                  <button
                    type="button"
                    className="publish-course-button"
                    disabled={busyId === course.id}
                    onClick={() =>
                      void handleAction(course.id, () =>
                        onPublish(course.id)
                      )
                    }
                  >
                    {busyId === course.id
                      ? 'Please wait...'
                      : 'Republish Course'}
                  </button>
                )}

              </div>
            </article>
          ))}
        </div>
      )}

    </section>
  );
}

export default MyCourses;
