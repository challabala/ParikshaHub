export const QUEUE_NAMES = {
  APPLICATION_EVENTS: 'application-events',
  ALLOCATION_EVENTS: 'allocation-events',
  EXAM_EVENTS: 'exam-events',
  EVALUATION_EVENTS: 'evaluation-events',
  NOTIFICATION_EVENTS: 'notification-events',
  DEAD_LETTER_EVENTS: 'dead-letter-events',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const EVENT_TYPES = {
  APPLICATION_CREATED: 'application.created',
  APPLICATION_SUBMITTED: 'application.submitted',
  APPLICATION_STATUS_CHANGED: 'application.status_changed',

  ALLOCATION_REQUESTED: 'allocation.requested',
  ALLOCATION_COMPLETED: 'allocation.completed',
  ALLOCATION_FAILED: 'allocation.failed',

  ADMIT_CARD_GENERATION_REQUESTED: 'admit_card.generation_requested',
  ADMIT_CARD_GENERATED: 'admit_card.generated',
  ATTENDANCE_RECORDED: 'attendance.recorded',
  SCAN_BATCH_CREATED: 'scan_batch.created',
  SCAN_BATCH_PROCESSED: 'scan_batch.processed',

  EVALUATION_REQUESTED: 'evaluation.requested',
  EVALUATION_COMPLETED: 'evaluation.completed',
  RESULTS_PUBLISHED: 'results.published',

  NOTIFICATION_REQUESTED: 'notification.requested',
  NOTIFICATION_SENT: 'notification.sent',
  NOTIFICATION_FAILED: 'notification.failed',
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];

export const SUPPORTED_EVENT_VERSION = 1;
