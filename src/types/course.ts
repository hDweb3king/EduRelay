
import type { Schema } from '../../amplify/data/resource';

export type Course = Schema['Course']['type'];

export type CourseLevel = NonNullable<Course['level']>;

export type CourseStatus = NonNullable<Course['status']>;

/**
 * Ownership is assigned by AWS Amplify.
 * The frontend must not supply instructorOwner.
 */
export type CourseInput = Omit<
  Course,
  'id' | 'createdAt' | 'updatedAt' | 'instructorOwner'
>;

export type CourseUpdateInput = Partial<CourseInput> & {
  id: string;
};

export type CourseFormValues = CourseInput;
