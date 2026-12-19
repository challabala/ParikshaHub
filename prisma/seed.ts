import 'dotenv/config';
import {
  PrismaClient,
  RecruitmentStatus,
  ExamStatus,
  ApplicationStatus,
  PaymentStatus,
  AllocationStatus,
  AdmitCardStatus,
  AttendanceStatus,
  ProcessingStatus,
  ObjectionStatus,
  ResultStatus,
  NotificationChannel,
  NotificationStatus,
} from '@prisma/client';
import { scryptSync } from 'node:crypto';

const prisma = new PrismaClient();

function hashDemoPassword(password: string): string {
  const salt = 'parikshahub-demo-salt';
  return scryptSync(password, salt, 64).toString('hex');
}

async function main(): Promise<void> {
  console.log('Seeding ParikshaHub database (idempotent)...');

  const demoPasswordHash = hashDemoPassword('Demo@12345');

  // 1. Roles
  const roleNames = [
    { name: 'ADMIN', description: 'System and examination administrator' },
    { name: 'EVALUATOR', description: 'Evaluates answer sheets and reviews objections' },
    { name: 'DEPARTMENT', description: 'Departmental oversight and reporting' },
    { name: 'CANDIDATE', description: 'Examination candidate' },
  ];

  const roles: Record<string, string> = {};
  for (const r of roleNames) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
    roles[r.name] = role.id;
  }

  // 2. Admin, Evaluator, and Department Users
  const adminSpecs = [
    { email: 'admin@parikshahub.local', phone: '+919000000001', role: 'ADMIN' },
    { email: 'evaluator@parikshahub.local', phone: '+919000000002', role: 'EVALUATOR' },
    { email: 'department@parikshahub.local', phone: '+919000000003', role: 'DEPARTMENT' },
  ];

  for (const admin of adminSpecs) {
    const user = await prisma.user.upsert({
      where: { email: admin.email },
      update: {},
      create: {
        email: admin.email,
        phone: admin.phone,
        passwordHash: demoPasswordHash,
        isActive: true,
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roles[admin.role] } },
      update: {},
      create: { userId: user.id, roleId: roles[admin.role] },
    });
  }

  // 3. 10 Candidate Users + Profiles
  const candidateProfiles = [];
  for (let i = 1; i <= 10; i++) {
    const pad = String(i).padStart(2, '0');
    const email = `candidate${pad}@parikshahub.local`;
    const phone = `+9191000000${pad}`;
    const regNo = `PH2026-REG-00${pad}`;

    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        phone,
        passwordHash: demoPasswordHash,
        isActive: true,
      },
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roles['CANDIDATE'] } },
      update: {},
      create: { userId: user.id, roleId: roles['CANDIDATE'] },
    });

    const profile = await prisma.candidateProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        registrationNumber: regNo,
        fullName: `Demo Candidate ${pad}`,
        dateOfBirth: new Date('1998-05-15T00:00:00.000Z'),
        gender: i % 2 === 0 ? 'FEMALE' : 'MALE',
        category: i % 3 === 0 ? 'OBC' : 'GENERAL',
        isPwD: i === 1,
        accessibilityNeeds: i === 1 ? 'GROUND_FLOOR_ACCESS' : null,
        address: `${i}0 Demo Street`,
        city: i <= 5 ? 'Lucknow' : 'Jaipur',
        state: i <= 5 ? 'Uttar Pradesh' : 'Rajasthan',
        pincode: i <= 5 ? '226001' : '302001',
        photoKey: `candidates/${regNo}/photo.jpg`,
        signatureKey: `candidates/${regNo}/signature.png`,
      },
    });
    candidateProfiles.push(profile);
  }

  // 4. Recruitments & Exams
  const rec1 = await prisma.recruitment.upsert({
    where: { code: 'REC-2026-CGL' },
    update: {},
    create: {
      code: 'REC-2026-CGL',
      title: 'Combined Graduate Level Recruitment 2026',
      description: 'State-level graduate recruitment examination',
      notificationNumber: 'NOTIF/2026/CGL/01',
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      endDate: new Date('2026-02-15T23:59:59.000Z'),
      status: RecruitmentStatus.PUBLISHED,
    },
  });

  const rec2 = await prisma.recruitment.upsert({
    where: { code: 'REC-2026-TECH' },
    update: {},
    create: {
      code: 'REC-2026-TECH',
      title: 'Junior Engineer Technical Recruitment 2026',
      description: 'Technical cadre recruitment examination',
      notificationNumber: 'NOTIF/2026/TECH/02',
      startDate: new Date('2026-03-01T00:00:00.000Z'),
      endDate: new Date('2026-04-15T23:59:59.000Z'),
      status: RecruitmentStatus.DRAFT,
    },
  });

  const exam1 = await prisma.exam.upsert({
    where: { code: 'EXAM-2026-CGL-T1' },
    update: {},
    create: {
      recruitmentId: rec1.id,
      code: 'EXAM-2026-CGL-T1',
      title: 'CGL Tier-1 Preliminary Examination',
      examDate: new Date('2026-05-10T09:00:00.000Z'),
      applicationFee: '500.00',
      allowMultipleApplications: false,
      status: ExamStatus.OPEN,
    },
  });

  await prisma.exam.upsert({
    where: { code: 'EXAM-2026-TECH-T1' },
    update: {},
    create: {
      recruitmentId: rec2.id,
      code: 'EXAM-2026-TECH-T1',
      title: 'Junior Engineer Paper-1',
      examDate: new Date('2026-06-20T09:00:00.000Z'),
      applicationFee: '750.00',
      allowMultipleApplications: false,
      status: ExamStatus.DRAFT,
    },
  });

  // 5. States, Districts, Centres, Rooms, Seats, Shifts
  const up = await prisma.state.upsert({
    where: { code: 'UP' },
    update: {},
    create: { code: 'UP', name: 'Uttar Pradesh' },
  });
  const rj = await prisma.state.upsert({
    where: { code: 'RJ' },
    update: {},
    create: { code: 'RJ', name: 'Rajasthan' },
  });

  const lko = await prisma.district.upsert({
    where: { code: 'UP-LKO' },
    update: {},
    create: { stateId: up.id, code: 'UP-LKO', name: 'Lucknow' },
  });
  const knp = await prisma.district.upsert({
    where: { code: 'UP-KNP' },
    update: {},
    create: { stateId: up.id, code: 'UP-KNP', name: 'Kanpur' },
  });
  const jpr = await prisma.district.upsert({
    where: { code: 'RJ-JPR' },
    update: {},
    create: { stateId: rj.id, code: 'RJ-JPR', name: 'Jaipur' },
  });

  const centre1 = await prisma.examinationCentre.upsert({
    where: { code: 'CTR-LKO-01' },
    update: {},
    create: {
      districtId: lko.id,
      code: 'CTR-LKO-01',
      name: 'Government Polytechnic Lucknow',
      address: 'Faizabad Road, Lucknow',
      isAccessible: true,
    },
  });
  const centre2 = await prisma.examinationCentre.upsert({
    where: { code: 'CTR-KNP-01' },
    update: {},
    create: {
      districtId: knp.id,
      code: 'CTR-KNP-01',
      name: 'Kanpur Institute of Technology',
      address: 'Rooma, Kanpur',
      isAccessible: true,
    },
  });
  await prisma.examinationCentre.upsert({
    where: { code: 'CTR-JPR-01' },
    update: {},
    create: {
      districtId: jpr.id,
      code: 'CTR-JPR-01',
      name: 'Jaipur Central Academy',
      address: 'MI Road, Jaipur',
      isAccessible: false,
    },
  });

  const room1 = await prisma.examinationRoom.upsert({
    where: { centreId_roomNumber: { centreId: centre1.id, roomNumber: 'R-101' } },
    update: {},
    create: {
      centreId: centre1.id,
      roomNumber: 'R-101',
      floor: 'Ground',
      capacity: 30,
      isAccessible: true,
    },
  });
  await prisma.examinationRoom.upsert({
    where: { centreId_roomNumber: { centreId: centre2.id, roomNumber: 'R-201' } },
    update: {},
    create: {
      centreId: centre2.id,
      roomNumber: 'R-201',
      floor: 'First',
      capacity: 30,
      isAccessible: false,
    },
  });

  const seats = [];
  for (let s = 1; s <= 5; s++) {
    const seat = await prisma.seat.upsert({
      where: { roomId_seatNumber: { roomId: room1.id, seatNumber: `S-0${s}` } },
      update: {},
      create: {
        roomId: room1.id,
        seatNumber: `S-0${s}`,
        isAccessible: s === 1,
      },
    });
    seats.push(seat);
  }

  const shift1 = await prisma.examShift.upsert({
    where: { examId_shiftCode: { examId: exam1.id, shiftCode: 'SHIFT-1' } },
    update: {},
    create: {
      examId: exam1.id,
      shiftCode: 'SHIFT-1',
      startTime: new Date('2026-05-10T09:00:00.000Z'),
      endTime: new Date('2026-05-10T11:00:00.000Z'),
    },
  });
  await prisma.examShift.upsert({
    where: { examId_shiftCode: { examId: exam1.id, shiftCode: 'SHIFT-2' } },
    update: {},
    create: {
      examId: exam1.id,
      shiftCode: 'SHIFT-2',
      startTime: new Date('2026-05-10T14:00:00.000Z'),
      endTime: new Date('2026-05-10T16:00:00.000Z'),
    },
  });

  // 6. Applications, Documents, Status History
  const appStatuses: ApplicationStatus[] = [
    ApplicationStatus.CONFIRMED,
    ApplicationStatus.CONFIRMED,
    ApplicationStatus.PAYMENT_PENDING,
    ApplicationStatus.SUBMITTED,
    ApplicationStatus.DRAFT,
  ];

  const applications = [];
  for (let i = 0; i < 5; i++) {
    const candidate = candidateProfiles[i];
    const appNo = `APP-2026-CGL-000${i + 1}`;
    const app = await prisma.application.upsert({
      where: { candidateId_examId: { candidateId: candidate.id, examId: exam1.id } },
      update: {},
      create: {
        applicationNumber: appNo,
        candidateId: candidate.id,
        examId: exam1.id,
        status: appStatuses[i],
        preferredDistrict1Id: lko.id,
        preferredDistrict2Id: knp.id,
        submittedAt: appStatuses[i] !== ApplicationStatus.DRAFT ? new Date('2026-01-15T10:00:00.000Z') : null,
      },
    });
    applications.push(app);

    const existingDoc = await prisma.applicationDocument.findFirst({
      where: { applicationId: app.id, documentType: 'PHOTO' },
    });
    if (!existingDoc) {
      await prisma.applicationDocument.create({
        data: {
          applicationId: app.id,
          documentType: 'PHOTO',
          objectKey: `applications/${appNo}/photo.jpg`,
          mimeType: 'image/jpeg',
          sizeBytes: 45120,
        },
      });
    }

    const existingHist = await prisma.applicationStatusHistory.findFirst({
      where: { applicationId: app.id, toStatus: appStatuses[i] },
    });
    if (!existingHist) {
      await prisma.applicationStatusHistory.create({
        data: {
          applicationId: app.id,
          fromStatus: null,
          toStatus: appStatuses[i],
          reason: 'Initial seeded status',
          changedBy: 'seed-script',
        },
      });
    }
  }

  // 7. Payments (Successful, Pending, Failed)
  const p1 = await prisma.payment.upsert({
    where: { idempotencyKey: 'pay-idem-001' },
    update: {},
    create: {
      applicationId: applications[0].id,
      idempotencyKey: 'pay-idem-001',
      gatewayOrderId: 'order_demo_001',
      gatewayTransactionId: 'txn_demo_001',
      amount: '500.00',
      status: PaymentStatus.SUCCESSFUL,
      paidAt: new Date('2026-01-15T10:05:00.000Z'),
    },
  });
  await prisma.paymentEvent.upsert({
    where: { gatewayEventId: 'evt_demo_001' },
    update: {},
    create: {
      paymentId: p1.id,
      eventType: 'payment.captured',
      gatewayEventId: 'evt_demo_001',
      payload: { orderId: 'order_demo_001', status: 'captured' },
    },
  });

  await prisma.payment.upsert({
    where: { idempotencyKey: 'pay-idem-002' },
    update: {},
    create: {
      applicationId: applications[2].id,
      idempotencyKey: 'pay-idem-002',
      gatewayOrderId: 'order_demo_002',
      amount: '500.00',
      status: PaymentStatus.PENDING,
    },
  });

  await prisma.payment.upsert({
    where: { idempotencyKey: 'pay-idem-003' },
    update: {},
    create: {
      applicationId: applications[3].id,
      idempotencyKey: 'pay-idem-003',
      gatewayOrderId: 'order_demo_003',
      gatewayTransactionId: 'txn_demo_003_failed',
      amount: '500.00',
      status: PaymentStatus.FAILED,
    },
  });

  // 8. Allocations, Admit Cards, Attendance, Answer Sheets, Scan Batch
  const alloc1 = await prisma.candidateAllocation.upsert({
    where: { candidateId_examId: { candidateId: candidateProfiles[0].id, examId: exam1.id } },
    update: {},
    create: {
      candidateId: candidateProfiles[0].id,
      examId: exam1.id,
      shiftId: shift1.id,
      centreId: centre1.id,
      roomId: room1.id,
      seatId: seats[0].id,
      status: AllocationStatus.ALLOCATED,
    },
  });

  await prisma.admitCard.upsert({
    where: { applicationId_version: { applicationId: applications[0].id, version: 1 } },
    update: {},
    create: {
      applicationId: applications[0].id,
      admitCardNumber: 'AC-2026-CGL-0001',
      version: 1,
      objectKey: 'admit-cards/AC-2026-CGL-0001.pdf',
      qrHash: 'qr-hash-demo-0001',
      status: AdmitCardStatus.GENERATED,
      isActive: true,
      generatedAt: new Date('2026-04-20T12:00:00.000Z'),
    },
  });

  const att1 = await prisma.attendance.upsert({
    where: { allocationId: alloc1.id },
    update: {},
    create: {
      allocationId: alloc1.id,
      status: AttendanceStatus.PRESENT,
      markedBy: 'invigilator-demo-01',
    },
  });

  const sheet1 = await prisma.answerSheet.upsert({
    where: { attendanceId: att1.id },
    update: {},
    create: {
      attendanceId: att1.id,
      sheetNumber: 'OMR-2026-0001',
      omrSerialNumber: 'SN-900001',
      objectKey: 'scans/BATCH-001/OMR-2026-0001.pdf',
      status: ProcessingStatus.COMPLETED,
    },
  });

  const batch1 = await prisma.scanBatch.upsert({
    where: { batchCode: 'BATCH-LKO-001' },
    update: {},
    create: {
      batchCode: 'BATCH-LKO-001',
      examId: exam1.id,
      centreId: centre1.id,
      status: ProcessingStatus.COMPLETED,
      totalSheets: 1,
      processedSheets: 1,
    },
  });

  await prisma.scanRecord.upsert({
    where: { idempotencyKey: 'scan-idem-001' },
    update: {},
    create: {
      batchId: batch1.id,
      answerSheetId: sheet1.id,
      idempotencyKey: 'scan-idem-001',
      objectKey: 'scans/BATCH-001/OMR-2026-0001.pdf',
      status: ProcessingStatus.COMPLETED,
      processedAt: new Date('2026-05-11T10:00:00.000Z'),
    },
  });

  // 9. Answer Key, Questions, Objection, Evaluation, Result, Publication
  const key1 = await prisma.answerKey.upsert({
    where: { examId_version: { examId: exam1.id, version: 1 } },
    update: {},
    create: {
      examId: exam1.id,
      version: 1,
      isFinal: true,
      publishedAt: new Date('2026-05-12T10:00:00.000Z'),
    },
  });

  await prisma.answerKeyQuestion.upsert({
    where: { answerKeyId_questionNumber: { answerKeyId: key1.id, questionNumber: 1 } },
    update: {},
    create: {
      answerKeyId: key1.id,
      questionNumber: 1,
      correctOptions: ['A'],
      isDropped: false,
      marks: '1.00',
      negativeMarks: '0.25',
    },
  });

  const existingObj = await prisma.answerKeyObjection.findFirst({
    where: { answerKeyId: key1.id, candidateId: candidateProfiles[0].id, questionNumber: 1 },
  });
  if (!existingObj) {
    await prisma.answerKeyObjection.create({
      data: {
        answerKeyId: key1.id,
        candidateId: candidateProfiles[0].id,
        questionNumber: 1,
        reason: 'Option B is also valid per standard textbook.',
        status: ObjectionStatus.REJECTED,
        resolutionNote: 'Reviewed by subject expert panel; Option A stands.',
      },
    });
  }

  const eval1 = await prisma.evaluation.upsert({
    where: { answerSheetId_evaluationVersion: { answerSheetId: sheet1.id, evaluationVersion: 1 } },
    update: {},
    create: {
      answerSheetId: sheet1.id,
      answerKeyId: key1.id,
      evaluationVersion: 1,
      rawScore: '1.00',
      correctCount: 1,
      wrongCount: 0,
      blankCount: 0,
      droppedCount: 0,
      breakdown: { q1: { selected: 'A', correct: ['A'], score: 1 } },
    },
  });

  await prisma.candidateResult.upsert({
    where: { evaluationId: eval1.id },
    update: {},
    create: {
      candidateId: candidateProfiles[0].id,
      examId: exam1.id,
      evaluationId: eval1.id,
      normalizedScore: '1.00',
      rank: 1,
      status: ResultStatus.PUBLISHED,
      revisionNumber: 1,
    },
  });

  await prisma.resultPublication.upsert({
    where: { examId_revisionNumber: { examId: exam1.id, revisionNumber: 1 } },
    update: {},
    create: {
      examId: exam1.id,
      revisionNumber: 1,
      publishedBy: 'evaluation@parikshahub.local',
      reason: 'Initial Tier-1 Result Publication',
      isActive: true,
    },
  });

  // 10. Notifications & Attempts
  const notif1 = await prisma.notification.upsert({
    where: { idempotencyKey: 'notif-idem-001' },
    update: {},
    create: {
      candidateId: candidateProfiles[0].id,
      channel: NotificationChannel.SMS,
      recipient: '+919100000001',
      templateCode: 'ADMIT_CARD_READY',
      idempotencyKey: 'notif-idem-001',
      status: NotificationStatus.DELIVERED,
    },
  });

  const existingAttempt1 = await prisma.notificationAttempt.findFirst({
    where: { notificationId: notif1.id, attemptNumber: 1 },
  });
  if (!existingAttempt1) {
    await prisma.notificationAttempt.create({
      data: {
        notificationId: notif1.id,
        attemptNumber: 1,
        providerMessageId: 'sms-msg-001',
        status: 'DELIVERED',
      },
    });
  }

  const notif2 = await prisma.notification.upsert({
    where: { idempotencyKey: 'notif-idem-002' },
    update: {},
    create: {
      candidateId: candidateProfiles[1].id,
      channel: NotificationChannel.WHATSAPP,
      recipient: '+919100000002',
      templateCode: 'PAYMENT_REMINDER',
      idempotencyKey: 'notif-idem-002',
      status: NotificationStatus.FAILED,
    },
  });

  const existingAttempt2 = await prisma.notificationAttempt.findFirst({
    where: { notificationId: notif2.id, attemptNumber: 1 },
  });
  if (!existingAttempt2) {
    await prisma.notificationAttempt.create({
      data: {
        notificationId: notif2.id,
        attemptNumber: 1,
        status: 'FAILED',
        failureReason: 'Vendor timeout',
      },
    });
  }

  // 11. Audit Log
  const existingAudit = await prisma.auditLog.findFirst({
    where: { entityType: 'ResultPublication', entityId: exam1.id, action: 'PUBLISH_RESULT' },
  });
  if (!existingAudit) {
    await prisma.auditLog.create({
      data: {
        actorId: 'evaluation@parikshahub.local',
        actorRole: 'EVALUATION_ADMIN',
        action: 'PUBLISH_RESULT',
        entityType: 'ResultPublication',
        entityId: exam1.id,
        correlationId: 'seed-corr-001',
        afterState: { revisionNumber: 1, status: 'PUBLISHED' },
      },
    });
  }

  console.log('ParikshaHub database seeding completed.');
}

main()
  .catch((err) => {
    console.error('Error seeding database:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
