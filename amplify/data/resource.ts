
import {
  type ClientSchema,
  a,
  defineData,
} from '@aws-amplify/backend';

import { createBookingFunction } from '../functions/create-booking/resource';
import { updateBookingStatusFunction } from '../functions/update-booking-status/resource';
import { createReviewFunction } from '../functions/create-review/resource';
import { initializePaymentFunction } from '../functions/initialize-payment/resource';
import { paystackWebhookFunction } from '../functions/paystack-webhook/resource';
import { enrollFreeCourseFunction } from '../functions/enroll-free-course/resource';

const schema = a.schema({

  // SHARED ENUMS
  BookingStatus: a.enum([
    'REQUESTED',
    'CONFIRMED',
    'DECLINED',
    'CANCELLED',
    'COMPLETED',
  ]),

  BookingDeliveryMode: a.enum([
    'ONLINE',
    'IN_PERSON',
  ]),

  LessonType: a.enum([
    'TEXT',
    'VIDEO',
    'PDF',
    'LINK',
  ]),

  PaymentPurpose: a.enum([
    'STUDENT_REGISTRATION',
    'TUTOR_REGISTRATION',
    'COURSE_PURCHASE',
  ]),

  PaymentStatus: a.enum([
    'PENDING',
    'SUCCESS',
    'FAILED',
  ]),

  EnrollmentStatus: a.enum([
    'ACTIVE',
    'REVOKED',
  ]),

  PaymentInitialization: a.customType({
    authorizationUrl: a.string().required(),
    reference: a.string().required(),
  }),

  // 1. USER PROFILES
  UserProfile: a.model({
    fullName: a.string().required(),
    email: a.email().required(),
    role: a.enum(['STUDENT', 'TUTOR']),
    phoneNumber: a.string(),
    bio: a.string(),
    profileImageUrl: a.url(),
    owner: a.string(),

  }).authorization(allow => [
    allow.owner(),
    allow.groups(['ADMINS']),
  ]),

  // 2. TUTOR PROFILES
  TutorProfile: a.model({
    fullName: a.string().required(),
    headline: a.string(),
    bio: a.string(),
    subjects: a.string().array(),
    qualifications: a.string().array(),
    experienceYears: a.integer(),
    hourlyRate: a.float(),
    currency: a.string(),
    teachingMode: a.enum(['ONLINE', 'IN_PERSON', 'BOTH']),
    location: a.string(),
    isAvailable: a.boolean(),

    owner: a.string().authorization(allow => [
      allow.owner().to(['read', 'delete']),
    ]),
  }).authorization(allow => [
    allow.authenticated().to(['read']),
    allow.owner(),
    allow.groups(['ADMINS']),
  ]),

  // 3. COURSES
  Course: a.model({
    title: a.string().required(),
    description: a.string().required(),
    category: a.string(),
    subject: a.string(),

    level: a.enum([
      'BEGINNER',
      'INTERMEDIATE',
      'ADVANCED',
    ]),

    price: a.float(),
    currency: a.string(),
    isFree: a.boolean(),
    durationHours: a.float(),
    thumbnailUrl: a.url(),
    learningOutcomes: a.string().array(),

    status: a.enum([
      'DRAFT',
      'PUBLISHED',
      'ARCHIVED',
    ]),

    instructorName: a.string().required(),

    instructorOwner: a.string().authorization(allow => [
      allow.authenticated().to(['read']),
      allow.ownerDefinedIn('instructorOwner').to(['read', 'delete']),
    ]),

  }).authorization(allow => [
    allow.authenticated().to(['read']),
    allow.ownerDefinedIn('instructorOwner'),
    allow.groups(['ADMINS']),
  ]),

  // 4. COURSE MODULES
  CourseModule: a.model({
    courseId: a.id().required(),
    title: a.string().required(),
    description: a.string(),
    order: a.integer().required(),
    instructorOwner: a.string().required(),

  }).authorization(allow => [
    allow.ownerDefinedIn('instructorOwner'),
    allow.groups(['ADMINS']),
  ]),

  // 5. COURSE LESSONS
  CourseLesson: a.model({
    courseId: a.id().required(),
    moduleId: a.id().required(),
    title: a.string().required(),
    description: a.string(),
    type: a.ref('LessonType').required(),
    content: a.string(),
    resourceUrl: a.url(),
    durationMinutes: a.integer(),
    order: a.integer().required(),
    isPreview: a.boolean(),
    instructorOwner: a.string().required(),

  }).authorization(allow => [
    allow.ownerDefinedIn('instructorOwner'),
    allow.groups(['ADMINS']),
  ]),

  // 6. PAYMENTS
  Payment: a.model({
    reference: a.string().required(),
    amountKobo: a.integer().required(),
    currency: a.string().required(),
    purpose: a.ref('PaymentPurpose').required(),
    status: a.ref('PaymentStatus').required(),
    userOwner: a.string().required(),
    courseId: a.id(),
    paidAt: a.datetime(),

  }).authorization(allow => [
    allow.ownerDefinedIn('userOwner').to(['read']),
    allow.groups(['ADMINS']),
  ]),

  // 7. REGISTRATION VERIFICATION
  RegistrationVerification: a.model({
    userOwner: a.string().required(),
    role: a.enum(['STUDENT', 'TUTOR']),
    isVerified: a.boolean().required(),
    paymentReference: a.string().required(),
    verifiedAt: a.datetime(),

  }).authorization(allow => [
    allow.ownerDefinedIn('userOwner').to(['read']),
    allow.groups(['ADMINS']),
  ]),

  // 8. COURSE ENROLMENTS
  CourseEnrollment: a.model({
    courseId: a.id().required(),
    studentOwner: a.string().required(),
    paymentReference: a.string(),
    status: a.ref('EnrollmentStatus').required(),
    enrolledAt: a.datetime().required(),

  }).authorization(allow => [
    allow.ownerDefinedIn('studentOwner').to(['read']),
    allow.groups(['ADMINS']),
  ]),

  // 9. BOOKINGS
  Booking: a.model({
    studentName: a.string().required(),
    studentEmail: a.email(),
    tutorProfileId: a.id().required(),
    tutorName: a.string().required(),
    subject: a.string().required(),
    sessionStartsAt: a.datetime().required(),
    durationMinutes: a.integer(),
    deliveryMode: a.ref('BookingDeliveryMode'),
    location: a.string(),
    studentMessage: a.string(),
    status: a.ref('BookingStatus'),
    studentOwner: a.string().required(),
    tutorOwner: a.string().required(),

  }).authorization(allow => [
    allow.ownerDefinedIn('studentOwner').to(['read']),
    allow.ownerDefinedIn('tutorOwner').to(['read']),
    allow.groups(['ADMINS']),
  ]),

  // 10. REVIEWS
  Review: a.model({
    bookingId: a.id().required(),
    tutorProfileId: a.id().required(),
    studentName: a.string().required(),
    rating: a.integer().required(),
    comment: a.string(),
    studentOwner: a.string().required(),
    tutorOwner: a.string().required(),

  }).authorization(allow => [
    allow.ownerDefinedIn('studentOwner').to(['read', 'delete']),
    allow.authenticated().to(['read']),
    allow.groups(['ADMINS']),
  ]),

  // 11. SECURE BOOKING REQUEST
  requestTutorBooking: a.mutation()
    .arguments({
      tutorProfileId: a.id().required(),
      subject: a.string().required(),
      sessionStartsAt: a.datetime().required(),
      durationMinutes: a.integer().required(),
      deliveryMode: a.ref('BookingDeliveryMode').required(),
      location: a.string(),
      studentMessage: a.string(),
    })
    .returns(a.ref('Booking'))
    .authorization(allow => [
      allow.authenticated(),
    ])
    .handler(a.handler.function(createBookingFunction)),

  // 12. SECURE BOOKING STATUS UPDATE
  updateBookingStatus: a.mutation()
    .arguments({
      bookingId: a.id().required(),
      status: a.ref('BookingStatus').required(),
    })
    .returns(a.ref('Booking'))
    .authorization(allow => [
      allow.authenticated(),
    ])
    .handler(a.handler.function(updateBookingStatusFunction)),

  // 13. SECURE STUDENT REVIEW SUBMISSION
  createTutorReview: a.mutation()
    .arguments({
      bookingId: a.id().required(),
      rating: a.integer().required(),
      comment: a.string(),
    })
    .returns(a.ref('Review'))
    .authorization(allow => [
      allow.authenticated(),
    ])
    .handler(a.handler.function(createReviewFunction)),

  // 14. INITIALIZE PAYSTACK PAYMENT
  initializePayment: a.mutation()
    .arguments({
      purpose: a.ref('PaymentPurpose').required(),
      courseId: a.id(),
    })
    .returns(a.ref('PaymentInitialization'))
    .authorization(allow => [
      allow.authenticated(),
    ])
    .handler(a.handler.function(initializePaymentFunction)),

  // 15. SECURE FREE-COURSE ENROLMENT
  enrollFreeCourse: a.mutation()
    .arguments({
      courseId: a.id().required(),
    })
    .returns(a.ref('CourseEnrollment'))
    .authorization(allow => [
      allow.authenticated(),
    ])
    .handler(a.handler.function(enrollFreeCourseFunction)),

}).authorization(allow => [
  allow.resource(createBookingFunction),
  allow.resource(updateBookingStatusFunction),
  allow.resource(createReviewFunction),
  allow.resource(initializePaymentFunction),
  allow.resource(paystackWebhookFunction),
  allow.resource(enrollFreeCourseFunction),
]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
