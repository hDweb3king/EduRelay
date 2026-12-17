
import { useCallback, useEffect, useState } from 'react';

import type {
  Course,
  CourseInput,
  CourseUpdateInput,
} from '../types/course';

import {
  getPublishedCourses,
  getTutorCourses,
  createCourse as createCourseService,
  updateCourse as updateCourseService,
  archiveCourse as archiveCourseService,
} from '../services/courseService';

type CourseView = 'STUDENT' | 'TUTOR';

interface UseCoursesOptions {
  view: CourseView;
  instructorOwner?: string;
}

export function useCourses({
  view,
  instructorOwner,
}: UseCoursesOptions) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      let results: Course[];

      if (view === 'STUDENT') {
        results = await getPublishedCourses();
      } else {
        if (!instructorOwner) {
          throw new Error('Tutor ownership information is required.');
        }

        results = await getTutorCourses(instructorOwner);
      }

      setCourses(results);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load courses.';

      setError(message);
    } finally {
      setLoading(false);
    }
  }, [view, instructorOwner]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: CourseInput) => {
    const course = await createCourseService(input);
    await refresh();
    return course;
  };

  const update = async (input: CourseUpdateInput) => {
    const course = await updateCourseService(input);
    await refresh();
    return course;
  };

  const publish = async (id: string) => {
    return update({
      id,
      status: 'PUBLISHED',
    });
  };

  const archive = async (id: string) => {
    const course = await archiveCourseService(id);
    await refresh();
    return course;
  };

  return {
    courses,
    loading,
    error,
    refresh,
    create,
    update,
    publish,
    archive,
  };
}
