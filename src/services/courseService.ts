
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

import type {
  Course,
  CourseInput,
  CourseUpdateInput,
} from '../types/course';

const client = generateClient<Schema>();

/**
 * Retrieve all published courses for the student marketplace.
 */
export async function getPublishedCourses(): Promise<Course[]> {
  const { data, errors } = await client.models.Course.list({
    filter: {
      status: { eq: 'PUBLISHED' },
    },
  });

  if (errors?.length) {
    throw new Error(errors.map(error => error.message).join(', '));
  }

  return data ?? [];
}

/**
 * Retrieve courses belonging to a particular tutor.
 */
export async function getTutorCourses(
  instructorOwner: string
): Promise<Course[]> {
  const { data, errors } = await client.models.Course.list({
    filter: {
      instructorOwner: { eq: instructorOwner },
    },
  });

  if (errors?.length) {
    throw new Error(errors.map(error => error.message).join(', '));
  }

  return data ?? [];
}

/**
 * Retrieve a single course by its ID.
 */
export async function getCourseById(
  id: string
): Promise<Course | null> {
  const { data, errors } = await client.models.Course.get({ id });

  if (errors?.length) {
    throw new Error(errors.map(error => error.message).join(', '));
  }

  return data;
}

/**
 * Create a new course.
 */
export async function createCourse(
  input: CourseInput
): Promise<Course> {
  const { data, errors } = await client.models.Course.create(input);

  if (errors?.length) {
    throw new Error(errors.map(error => error.message).join(', '));
  }

  if (!data) {
    throw new Error('Course creation failed. No course was returned.');
  }

  return data;
}

/**
 * Update an existing course.
 */
export async function updateCourse(
  input: CourseUpdateInput
): Promise<Course> {
  const { id, ...updates } = input;

  const { data, errors } = await client.models.Course.update({
    id,
    ...updates,
  });

  if (errors?.length) {
    throw new Error(errors.map(error => error.message).join(', '));
  }

  if (!data) {
    throw new Error('Course update failed. No course was returned.');
  }

  return data;
}

/**
 * Archive a course without permanently deleting it.
 */
export async function archiveCourse(id: string): Promise<Course> {
  return updateCourse({
    id,
    status: 'ARCHIVED',
  });
}
