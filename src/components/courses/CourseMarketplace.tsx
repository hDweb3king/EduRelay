
import { useMemo, useState } from 'react';
import type { Course } from '../../types/course';
import CourseCard from './CourseCard';

interface CourseMarketplaceProps {
  courses: Course[];
  loading: boolean;
  error: string | null;
  onViewCourse: (course: Course) => void;
}

function CourseMarketplace({
  courses,
  loading,
  error,
  onViewCourse,
}: CourseMarketplaceProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');

  const publishedCourses = useMemo(
    () => courses.filter(course => course.status === 'PUBLISHED'),
    [courses]
  );

  const categories = useMemo(() => {
    return Array.from(
      new Set(
        publishedCourses
          .map(course => course.category?.trim())
          .filter((category): category is string => Boolean(category))
      )
    ).sort();
  }, [publishedCourses]);

  const filteredCourses = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    const result = publishedCourses.filter(course => {
      const matchesSearch =
        !search ||
        course.title.toLowerCase().includes(search) ||
        course.description.toLowerCase().includes(search) ||
        (course.subject ?? '').toLowerCase().includes(search) ||
        (course.category ?? '').toLowerCase().includes(search) ||
        course.instructorName.toLowerCase().includes(search);

      const matchesCategory =
        selectedCategory === 'ALL' ||
        course.category === selectedCategory;

      const matchesLevel =
        selectedLevel === 'ALL' ||
        course.level === selectedLevel;

      return matchesSearch && matchesCategory && matchesLevel;
    });

    return result.sort((a, b) => {
      if (sortBy === 'price-low') {
        return (a.isFree ? 0 : a.price ?? 0) -
          (b.isFree ? 0 : b.price ?? 0);
      }

      if (sortBy === 'price-high') {
        return (b.isFree ? 0 : b.price ?? 0) -
          (a.isFree ? 0 : a.price ?? 0);
      }

      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }

      return 0;
    });
  }, [
    publishedCourses,
    searchTerm,
    selectedCategory,
    selectedLevel,
    sortBy,
  ]);

  if (loading) {
    return (
      <section className="course-marketplace">
        <div className="courses-loading">
          Loading available courses...
        </div>
      </section>
    );
  }

  return (
    <section className="course-marketplace">
      <div className="course-marketplace-header">
        <div>
          <span className="marketplace-eyebrow">
            LEARN. GROW. ACHIEVE.
          </span>

          <h2>Explore Courses</h2>

          <p>
            Discover expert-led courses, develop new skills
            and learn at your own pace.
          </p>
        </div>

        <div className="marketplace-course-count">
          <strong>{publishedCourses.length}</strong>
          <span>Published courses</span>
        </div>
      </div>

      <div className="course-marketplace-toolbar">
        <div className="course-search-wrapper">
          <span aria-hidden="true">⌕</span>

          <input
            type="search"
            value={searchTerm}
            onChange={event => setSearchTerm(event.target.value)}
            placeholder="Search courses, subjects or instructors..."
            aria-label="Search courses"
          />
        </div>

        <div className="course-filter-group">
          <select
            value={selectedCategory}
            onChange={event => setSelectedCategory(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="ALL">All Categories</option>

            {categories.map(category => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          <select
            value={selectedLevel}
            onChange={event => setSelectedLevel(event.target.value)}
            aria-label="Filter by level"
          >
            <option value="ALL">All Levels</option>
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>

          <select
            value={sortBy}
            onChange={event => setSortBy(event.target.value)}
            aria-label="Sort courses"
          >
            <option value="newest">Default order</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
            <option value="title">Course Title</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="courses-error" role="alert">
          {error}
        </div>
      )}

      {!error && filteredCourses.length === 0 ? (
        <div className="courses-empty">
          <h3>
            {publishedCourses.length === 0
              ? 'No published courses yet'
              : 'No courses found'}
          </h3>

          <p>
            {publishedCourses.length === 0
              ? 'New courses from EduRelay tutors will appear here.'
              : 'Try another search term or adjust your filters.'}
          </p>

          {(searchTerm ||
            selectedCategory !== 'ALL' ||
            selectedLevel !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('ALL');
                setSelectedLevel('ALL');
                setSortBy('newest');
              }}
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="course-results-heading">
            <span>
              Showing <strong>{filteredCourses.length}</strong> courses
            </span>
          </div>

          <div className="courses-grid">
            {filteredCourses.map(course => (
              <CourseCard
                key={course.id}
                course={course}
                onView={onViewCourse}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default CourseMarketplace;
