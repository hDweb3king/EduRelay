
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

const client = generateClient<Schema>();

function checkErrors(errors: readonly { message?: string }[] | undefined) {
  if (errors?.length) {
    throw new Error(
      errors.map(error => error.message || 'Unknown error').join(', ')
    );
  }
}

// MODULES

export async function getCourseModules(courseId: string) {
  const { data, errors } = await client.models.CourseModule.list({
    filter: {
      courseId: { eq: courseId },
    },
    limit: 1000,
  });

  checkErrors(errors);

  return [...(data ?? [])].sort((a, b) => a.order - b.order);
}

export async function createCourseModule(input: {
  courseId: string;
  title: string;
  description?: string;
  order: number;
  instructorOwner: string;
}) {
  const { data, errors } = await client.models.CourseModule.create(input);

  checkErrors(errors);

  if (!data) throw new Error('Could not create course module.');

  return data;
}

export async function updateCourseModule(input: {
  id: string;
  title?: string;
  description?: string | null;
  order?: number;
}) {
  const { data, errors } = await client.models.CourseModule.update(input);

  checkErrors(errors);

  if (!data) throw new Error('Could not update course module.');

  return data;
}

export async function deleteCourseModule(id: string) {
  const { errors } = await client.models.CourseModule.delete({ id });

  checkErrors(errors);
}

// LESSONS

export async function getModuleLessons(moduleId: string) {
  const { data, errors } = await client.models.CourseLesson.list({
    filter: {
      moduleId: { eq: moduleId },
    },
    limit: 1000,
  });

  checkErrors(errors);

  return [...(data ?? [])].sort((a, b) => a.order - b.order);
}

export async function createCourseLesson(input: {
  courseId: string;
  moduleId: string;
  title: string;
  description?: string;
  type: 'TEXT' | 'VIDEO' | 'PDF' | 'LINK';
  content?: string;
  resourceUrl?: string;
  durationMinutes?: number;
  order: number;
  isPreview?: boolean;
  instructorOwner: string;
}) {
  const { data, errors } = await client.models.CourseLesson.create(input);

  checkErrors(errors);

  if (!data) throw new Error('Could not create course lesson.');

  return data;
}

export async function updateCourseLesson(input: {
  id: string;
  title?: string;
  description?: string | null;
  type?: 'TEXT' | 'VIDEO' | 'PDF' | 'LINK';
  content?: string | null;
  resourceUrl?: string | null;
  durationMinutes?: number | null;
  order?: number;
  isPreview?: boolean | null;
}) {
  const { data, errors } = await client.models.CourseLesson.update(input);

  checkErrors(errors);

  if (!data) throw new Error('Could not update course lesson.');

  return data;
}

export async function deleteCourseLesson(id: string) {
  const { errors } = await client.models.CourseLesson.delete({ id });

  checkErrors(errors);
}
