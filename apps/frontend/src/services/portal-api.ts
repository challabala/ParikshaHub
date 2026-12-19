import { apiFetch } from '../lib/api';

export interface Recruitment {
  id: string;
  code: string;
  title: string;
  status: string;
  endDate: string;
  exams: Array<{ id: string; code: string; title: string; examDate: string; status: string }>;
}

export interface ApplicationItem {
  id: string;
  applicationNumber: string;
  status: string;
  submittedAt: string | null;
  exam: { id: string; code: string; title: string; examDate: string };
}

export interface PaymentItem {
  id: string;
  applicationId: string;
  gatewayOrderId: string | null;
  gatewayTransactionId: string | null;
  amount: string;
  status: string;
  createdAt: string;
}

export interface AllocationItem {
  id: string;
  status: string;
  exam: { id: string; code: string; title: string; examDate: string };
  centre: { code: string; name: string; address: string };
  shift: { shiftCode: string; startTime: string; endTime: string };
  room: { roomNumber: string; floor: string | null };
  seat: { seatNumber: string };
}

export interface AdmitCardItem {
  id: string;
  admitCardNumber: string;
  version: number;
  qrHash: string;
  status: string;
  isActive: boolean;
  application: {
    applicationNumber: string;
    exam: { id: string; code: string; title: string; examDate: string };
  };
}

export interface ResultItem {
  id: string;
  status: string;
  normalizedScore: string | null;
  rank: number | null;
  exam: { code: string; title: string; examDate: string };
  evaluation: { rawScore: string; correctCount: number; wrongCount: number; blankCount: number };
}

export const portalApi = {
  // Candidate
  getRecruitments: () => apiFetch<Recruitment[]>('/api/v1/recruitments'),
  getMyApplications: () => apiFetch<ApplicationItem[]>('/api/v1/applications/my'),
  createApplication: (examId: string) =>
    apiFetch<ApplicationItem>('/api/v1/applications', {
      method: 'POST',
      body: JSON.stringify({ examId }),
    }),
  submitApplication: (id: string) =>
    apiFetch<ApplicationItem>(`/api/v1/applications/${id}/submit`, { method: 'POST' }),
  getMyPayments: () => apiFetch<PaymentItem[]>('/api/v1/payments/my'),
  initiatePayment: (applicationId: string, idempotencyKey: string) =>
    apiFetch<PaymentItem>('/api/v1/payments/initiate', {
      method: 'POST',
      body: JSON.stringify({ applicationId, idempotencyKey }),
    }),
  simulateCompletePayment: (paymentId: string) =>
    apiFetch(`/api/v1/payments/simulator/${paymentId}/complete`, { method: 'POST' }),
  getMyAllocations: () => apiFetch<AllocationItem[]>('/api/v1/allocations/my'),
  getMyAdmitCards: () => apiFetch<AdmitCardItem[]>('/api/v1/admit-cards/my'),
  getMyResults: () => apiFetch<ResultItem[]>('/api/v1/results/my'),

  // Admin & Staff
  getExams: () =>
    apiFetch<Array<{ id: string; code: string; title: string; examDate: string; status: string }>>(
      '/api/v1/exams',
    ),
  allocateExam: (examId: string) =>
    apiFetch(`/api/v1/admin/exams/${examId}/allocate`, { method: 'POST' }),
  generateAdmitCards: (examId: string) =>
    apiFetch(`/api/v1/admin/exams/${examId}/admit-cards/generate`, { method: 'POST' }),
  verifyQr: (qrHash: string) =>
    apiFetch<{ outcome: string; valid: boolean; admitCardNumber?: string; version?: number }>(
      '/api/v1/exam-verification/verify',
      { method: 'POST', body: JSON.stringify({ qrHash }) },
    ),
  publishResults: (examId: string) =>
    apiFetch(`/api/v1/admin/exams/${examId}/results/publish`, {
      method: 'POST',
      body: JSON.stringify({ revisionNumber: 1, reason: 'Published via Admin Portal' }),
    }),
  getQueueDiagnostics: () =>
    apiFetch<{
      outbox: { pending: number; processing: number; failed: number };
      deadLetterCount: number;
      queues: Array<{ name: string; waiting: number; active: number; completed: number; failed: number }>;
    }>('/api/v1/admin/queues'),
  getDeadLetterEvents: () =>
    apiFetch<
      Array<{
        id: string;
        eventId: string;
        eventType: string;
        sourceQueue: string;
        failureReason: string;
        replayedAt: string | null;
      }>
    >('/api/v1/admin/events/dead-letter'),
  replayDeadLetter: (id: string) =>
    apiFetch(`/api/v1/admin/events/dead-letter/${id}/replay`, { method: 'POST' }),
};
