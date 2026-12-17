
import type { Course } from '../../types/course';

interface CourseDetailsProps {
  course: Course;
  onBack: () => void;
  onEnroll?: (course: Course) => void;
}

function CourseDetails({
  course,
  onBack,
  onEnroll,
}: CourseDetailsProps) {
  const price = course.isFree
    ? 'Free'
    : `${course.currency ?? 'NGN'} ${course.price ?? 0}`;

  return (
    <section className="course-details">
      <button
        type="button"
        className="course-back-button"
        onClick={onBack}
      >
        ← Back to Courses
      </button>

      <div className="course-details-layout">
        <div className="course-details-main">
          {course.thumbnailUrl && (
            <img
              className="course-details-image"
              src={course.thumbnailUrl}
              alt={course.title}
            />
          )}

          <span className="course-category">
            {course.category ?? 'General'}
          </span>

          <h1>{course.title}</h1>

          <p className="course-details-description">
            {course.description}
          </p>

          <div className="course-details-meta">
            <span>Level: {course.level ?? 'All Levels'}</span>
            <span>
              Duration:{' '}
              {course.durationHours
                ? `${course.durationHours} hours`
                : 'Flexible'}
            </span>
            <span>Subject: {course.subject ?? 'General'}</span>
          </div>

          <div className="course-learning-outcomes">
            <h2>What You Will Learn</h2>

            {course.learningOutcomes?.length ? (
              <ul>
                {course.learningOutcomes.map((outcome, index) => (
                  <li key={`${index}-${outcome}`}>
                    {outcome}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Learning outcomes have not been added yet.</p>
            )}
          </div>
        </div>

        <aside className="course-details-sidebar">
          <h2>Course Information</h2>

          <p className="course-details-price">{price}</p>

          <p>
            <strong>Instructor:</strong> {course.instructorName}
          </p>

          <p>
            <strong>Course level:</strong>{' '}
            {course.level ?? 'All Levels'}
          </p>

          {onEnroll && (
            <button
              type="button"
              className="course-enroll-button"
              onClick={() => onEnroll(course)}
            >
              Enrol in Course
            </button>
          )}
        </aside>
      </div>
    </section>
  );
}

export default CourseDetails;
