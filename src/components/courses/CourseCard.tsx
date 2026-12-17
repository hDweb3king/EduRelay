
import type { Course } from '../../types/course';

interface CourseCardProps {
  course: Course;
  onView?: (course: Course) => void;
  onEdit?: (course: Course) => void;
  showEdit?: boolean;
}

function CourseCard({
  course,
  onView,
  onEdit,
  showEdit = false,
}: CourseCardProps) {
  const price = course.isFree
    ? 'Free'
    : `${course.currency ?? 'NGN'} ${course.price ?? 0}`;

  return (
    <article className="course-card">
      <div className="course-card-image">
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt={course.title}
          />
        ) : (
          <div className="course-image-placeholder">
            <span>EduRelay</span>
          </div>
        )}

        <span className={`course-status ${course.status?.toLowerCase()}`}>
          {course.status ?? 'DRAFT'}
        </span>
      </div>

      <div className="course-card-content">
        <span className="course-category">
          {course.category ?? 'General'}
        </span>

        <h3>{course.title}</h3>

        <p className="course-description">
          {course.description}
        </p>

        <div className="course-meta">
          <span>{course.level ?? 'All Levels'}</span>
          <span>
            {course.durationHours
              ? `${course.durationHours} hours`
              : 'Flexible duration'}
          </span>
        </div>

        <div className="course-card-footer">
          <div>
            <strong>{price}</strong>
            <small>Instructor: {course.instructorName}</small>
          </div>

          <div className="course-card-actions">
            {onView && (
              <button
                type="button"
                onClick={() => onView(course)}
              >
                View
              </button>
            )}

            {showEdit && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(course)}
              >
                Edit
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default CourseCard;
