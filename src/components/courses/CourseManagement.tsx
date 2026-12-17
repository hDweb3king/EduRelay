
import { useState } from 'react';

import type { Course } from '../../types/course';

import { useCourses } from '../../hooks/useCourses';
import CourseForm from './CourseForm';
import MyCourses from './MyCourses';
import CourseContentManager from './CourseContentManager';

interface CourseManagementProps {
  instructorName: string;
  instructorOwner: string;
}

function CourseManagement({
  instructorName,
  instructorOwner,
}: CourseManagementProps) {
  const {
    courses,
    loading,
    error,
    create,
    update,
    publish,
    archive,
  } = useCourses({
    view: 'TUTOR',
    instructorOwner,
  });

  const [showForm, setShowForm] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | undefined>();
  const [contentCourse, setContentCourse] = useState<Course | undefined>();

  function handleCreate() {
    setSelectedCourse(undefined);
    setShowForm(true);
  }

  function handleEdit(course: Course) {
    setSelectedCourse(course);
    setShowForm(true);
  }

  function handleManageContent(course: Course) {
    setContentCourse(course);
  }

  async function handleSubmit(input: import('../../types/course').CourseInput) {
    if (selectedCourse) {
      await update({
        id: selectedCourse.id,
        ...input,
      });
    } else {
      await create(input);
    }

    setShowForm(false);
    setSelectedCourse(undefined);
  }

  function handleCancel() {
    setShowForm(false);
    setSelectedCourse(undefined);
  }

  if (contentCourse) {
    return (
      <CourseContentManager
        course={contentCourse}
        instructorOwner={instructorOwner}
        onBack={() => setContentCourse(undefined)}
      />
    );
  }

  if (showForm) {
    return (
      <CourseForm
        instructorName={instructorName}
        initialCourse={selectedCourse}
        onSubmit={handleSubmit}
        onCancel={handleCancel}
      />
    );
  }

  return (
    <MyCourses
      courses={courses}
      loading={loading}
      error={error}
      onCreate={handleCreate}
      onEdit={handleEdit}
      onManageContent={handleManageContent}
      onPublish={publish}
      onArchive={archive}
    />
  );
}

export default CourseManagement;
