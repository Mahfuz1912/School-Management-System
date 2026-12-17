// tests/e2e-admin/support/seed.ts
// Idempotent seed for three test schools + admin users.
// Uses fixed IDs for reproducibility. Safe to rerun.
// Exports async function seedAll() returning created ids.

import { PrismaClient } from "@prisma/client";
import { validateEnvAndGetDbUrl, assertQaSlug } from "./env";
import { hash } from "bcryptjs";

export interface SeedResult {
  schoolA: { id: string; slug: string };
  schoolB: { id: string; slug: string };
  schoolQ: { id: string; slug: string };
  adminA: { id: string; email: string; schoolId: string };
  adminB: { id: string; email: string; schoolId: string };
  adminQ: { id: string; email: string; schoolId: string };
  headTeacherA: { id: string; email: string; schoolId: string };
  headTeacherB: { id: string; email: string; schoolId: string };
  headTeacherQ: { id: string; email: string; schoolId: string };
  teacherA: { id: string; email: string; schoolId: string };
  teacherB: { id: string; email: string; schoolId: string };
  teacherQ: { id: string; email: string; schoolId: string };
  studentA: { id: string; studentId: string; schoolId: string; password: string };
  studentB: { id: string; studentId: string; schoolId: string; password: string };
  parentA: { id: string; phone: string; schoolId: string };
  parentB: { id: string; phone: string; schoolId: string };
}

export async function seedAll(): Promise<SeedResult> {
  const dbUrl = validateEnvAndGetDbUrl();
  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

  const currentYear = new Date().getUTCFullYear();
  const yearStart = new Date(Date.UTC(currentYear, 0, 1));
  const yearEnd = new Date(Date.UTC(currentYear, 11, 31));

  // School A: normal quota
  assertQaSlug("qa-school-a");
  const schoolA = await prisma.school.upsert({
    where: { slug: "qa-school-a" },
    update: {
      name: "QA School A",
      eiin: "990001",
      address: "Test Address A",
      status: "ACTIVE",
      planTier: "TRIAL",
      maxStudents: 150,
      maxTeachers: 25,
      isPublicListed: false,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    create: {
      slug: "qa-school-a",
      name: "QA School A",
      eiin: "990001",
      address: "Test Address A",
      status: "ACTIVE",
      planTier: "TRIAL",
      maxStudents: 150,
      maxTeachers: 25,
      isPublicListed: false,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  // School B: normal quota (for tenant isolation)
  assertQaSlug("qa-school-b");
  const schoolB = await prisma.school.upsert({
    where: { slug: "qa-school-b" },
    update: {
      name: "QA School B",
      eiin: "990002",
      address: "Test Address B",
      status: "ACTIVE",
      planTier: "TRIAL",
      maxStudents: 150,
      maxTeachers: 25,
      isPublicListed: false,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    create: {
      slug: "qa-school-b",
      name: "QA School B",
      eiin: "990002",
      address: "Test Address B",
      status: "ACTIVE",
      planTier: "TRIAL",
      maxStudents: 150,
      maxTeachers: 25,
      isPublicListed: false,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  // School Q: quota = 2 students
  assertQaSlug("qa-school-quota");
  const schoolQ = await prisma.school.upsert({
    where: { slug: "qa-school-quota" },
    update: {
      name: "QA School Quota",
      eiin: "990003",
      address: "Test Address Q",
      status: "ACTIVE",
      planTier: "TRIAL",
      maxStudents: 2,
      maxTeachers: 25,
      isPublicListed: false,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    create: {
      slug: "qa-school-quota",
      name: "QA School Quota",
      eiin: "990003",
      address: "Test Address Q",
      status: "ACTIVE",
      planTier: "TRIAL",
      maxStudents: 2,
      maxTeachers: 25,
      isPublicListed: false,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  // Admin A
  const adminA = await prisma.user.upsert({
    where: { googleEmail: "admin-a@qa.test" },
    update: {
      schoolId: schoolA.id,
      role: "ADMIN",
      fullName: "Admin A",
      supabaseAuthId: "supabase-admin-a-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "admin-a@qa.test",
      supabaseAuthId: "supabase-admin-a-fixed-id",
      role: "ADMIN",
      schoolId: schoolA.id,
      fullName: "Admin A",
    },
  });

  // Admin B
  const adminB = await prisma.user.upsert({
    where: { googleEmail: "admin-b@qa.test" },
    update: {
      schoolId: schoolB.id,
      role: "ADMIN",
      fullName: "Admin B",
      supabaseAuthId: "supabase-admin-b-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "admin-b@qa.test",
      supabaseAuthId: "supabase-admin-b-fixed-id",
      role: "ADMIN",
      schoolId: schoolB.id,
      fullName: "Admin B",
    },
  });

  // Admin Q
  const adminQ = await prisma.user.upsert({
    where: { googleEmail: "admin-q@qa.test" },
    update: {
      schoolId: schoolQ.id,
      role: "ADMIN",
      fullName: "Admin Q",
      supabaseAuthId: "supabase-admin-q-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "admin-q@qa.test",
      supabaseAuthId: "supabase-admin-q-fixed-id",
      role: "ADMIN",
      schoolId: schoolQ.id,
      fullName: "Admin Q",
    },
  });

  // HeadTeacher A
  const headTeacherA = await prisma.user.upsert({
    where: { googleEmail: "headteacher-a@qa.test" },
    update: {
      schoolId: schoolA.id,
      role: "HEADTEACHER",
      fullName: "HeadTeacher A",
      supabaseAuthId: "supabase-headteacher-a-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "headteacher-a@qa.test",
      supabaseAuthId: "supabase-headteacher-a-fixed-id",
      role: "HEADTEACHER",
      schoolId: schoolA.id,
      fullName: "HeadTeacher A",
    },
  });

  // HeadTeacher B
  const headTeacherB = await prisma.user.upsert({
    where: { googleEmail: "headteacher-b@qa.test" },
    update: {
      schoolId: schoolB.id,
      role: "HEADTEACHER",
      fullName: "HeadTeacher B",
      supabaseAuthId: "supabase-headteacher-b-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "headteacher-b@qa.test",
      supabaseAuthId: "supabase-headteacher-b-fixed-id",
      role: "HEADTEACHER",
      schoolId: schoolB.id,
      fullName: "HeadTeacher B",
    },
  });

  // HeadTeacher Q
  const headTeacherQ = await prisma.user.upsert({
    where: { googleEmail: "headteacher-q@qa.test" },
    update: {
      schoolId: schoolQ.id,
      role: "HEADTEACHER",
      fullName: "HeadTeacher Q",
      supabaseAuthId: "supabase-headteacher-q-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "headteacher-q@qa.test",
      supabaseAuthId: "supabase-headteacher-q-fixed-id",
      role: "HEADTEACHER",
      schoolId: schoolQ.id,
      fullName: "HeadTeacher Q",
    },
  });

  // Teacher A
  const teacherA = await prisma.user.upsert({
    where: { googleEmail: "teacher-a@qa.test" },
    update: {
      schoolId: schoolA.id,
      role: "TEACHER",
      fullName: "Teacher A",
      supabaseAuthId: "supabase-teacher-a-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "teacher-a@qa.test",
      supabaseAuthId: "supabase-teacher-a-fixed-id",
      role: "TEACHER",
      schoolId: schoolA.id,
      fullName: "Teacher A",
    },
  });

  // Teacher B
  const teacherB = await prisma.user.upsert({
    where: { googleEmail: "teacher-b@qa.test" },
    update: {
      schoolId: schoolB.id,
      role: "TEACHER",
      fullName: "Teacher B",
      supabaseAuthId: "supabase-teacher-b-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "teacher-b@qa.test",
      supabaseAuthId: "supabase-teacher-b-fixed-id",
      role: "TEACHER",
      schoolId: schoolB.id,
      fullName: "Teacher B",
    },
  });

  // Teacher Q
  const teacherQ = await prisma.user.upsert({
    where: { googleEmail: "teacher-q@qa.test" },
    update: {
      schoolId: schoolQ.id,
      role: "TEACHER",
      fullName: "Teacher Q",
      supabaseAuthId: "supabase-teacher-q-fixed-id",
      deletedAt: null,
    },
    create: {
      googleEmail: "teacher-q@qa.test",
      supabaseAuthId: "supabase-teacher-q-fixed-id",
      role: "TEACHER",
      schoolId: schoolQ.id,
      fullName: "Teacher Q",
    },
  });

  // Study years for each school
  for (const school of [schoolA, schoolB, schoolQ]) {
    await prisma.studyYear.upsert({
      where: { schoolId_name: { schoolId: school.id, name: String(currentYear) } },
      update: {
        startDate: yearStart,
        endDate: yearEnd,
        isCurrent: true,
      },
      create: {
        schoolId: school.id,
        name: String(currentYear),
        startDate: yearStart,
        endDate: yearEnd,
        isCurrent: true,
      },
    });
  }

  // Create classes and sections for each school (needed for student FK constraints)
  for (const school of [schoolA, schoolB, schoolQ]) {
    const class1 = await prisma.class.upsert({
      where: { schoolId_name: { schoolId: school.id, name: "Class 1" } },
      update: { name: "Class 1" },
      create: { schoolId: school.id, name: "Class 1" },
    });
    const section1 = await prisma.section.upsert({
      where: { classId_name: { classId: class1.id, name: "Section A" } },
      update: { name: "Section A" },
      create: { schoolId: school.id, classId: class1.id, name: "Section A" },
    });
  }

  // Student A
  const classA = await prisma.class.findFirst({ where: { schoolId: schoolA.id, name: "Class 1" }, select: { id: true } });
  const sectionA = await prisma.section.findFirst({ where: { classId: classA?.id, name: "Section A" }, select: { id: true } });

  const studentA = await prisma.student.upsert({
    where: { schoolId_studentIdNumber: { schoolId: schoolA.id, studentIdNumber: "STU-2025-0001" } },
    update: {
      fullName: "Student A",
      classId: classA?.id ?? "",
      sectionId: sectionA?.id ?? "",
      guardianPhoneNumber: "+8801700000001",
      passwordHash: await hash("STU-2025-0001", 12),
      admissionYear: currentYear,
      classRoll: 1,
      renewed: true,
    },
    create: {
      schoolId: schoolA.id,
      studentIdNumber: "STU-2025-0001",
      fullName: "Student A",
      classId: classA?.id ?? "",
      sectionId: sectionA?.id ?? "",
      guardianPhoneNumber: "+8801700000001",
      passwordHash: await hash("STU-2025-0001", 12),
      admissionYear: currentYear,
      classRoll: 1,
      renewed: true,
    },
  });

  // Student B
  const classB = await prisma.class.findFirst({ where: { schoolId: schoolB.id, name: "Class 1" }, select: { id: true } });
  const sectionB = await prisma.section.findFirst({ where: { classId: classB?.id, name: "Section A" }, select: { id: true } });

  const studentB = await prisma.student.upsert({
    where: { schoolId_studentIdNumber: { schoolId: schoolB.id, studentIdNumber: "STU-2025-0002" } },
    update: {
      fullName: "Student B",
      classId: classB?.id ?? "",
      sectionId: sectionB?.id ?? "",
      guardianPhoneNumber: "+8801700000002",
      passwordHash: await hash("STU-2025-0002", 12),
      admissionYear: currentYear,
      classRoll: 1,
      renewed: true,
    },
    create: {
      schoolId: schoolB.id,
      studentIdNumber: "STU-2025-0002",
      fullName: "Student B",
      classId: classB?.id ?? "",
      sectionId: sectionB?.id ?? "",
      guardianPhoneNumber: "+8801700000002",
      passwordHash: await hash("STU-2025-0002", 12),
      admissionYear: currentYear,
      classRoll: 1,
      renewed: true,
    },
  });

  // Create Parent User records (for parent authentication via phone number)
  // Use supabaseAuthId as unique identifier since phone is not a unique field in User model
  // Use TEACHER role in DB (valid UserRole), session will use PARENT role
  const parentA = await prisma.user.upsert({
    where: { supabaseAuthId: "supabase-parent-a-fixed-id" },
    update: {
      schoolId: schoolA.id,
      role: "TEACHER",
      fullName: "Parent A",
      phone: "+8801700000001",
      deletedAt: null,
    },
    create: {
      supabaseAuthId: "supabase-parent-a-fixed-id",
      role: "TEACHER",
      schoolId: schoolA.id,
      fullName: "Parent A",
      phone: "+8801700000001",
    },
  });

  const parentB = await prisma.user.upsert({
    where: { supabaseAuthId: "supabase-parent-b-fixed-id" },
    update: {
      schoolId: schoolB.id,
      role: "TEACHER",
      fullName: "Parent B",
      deletedAt: null,
    },
    create: {
      supabaseAuthId: "supabase-parent-b-fixed-id",
      role: "TEACHER",
      schoolId: schoolB.id,
      fullName: "Parent B",
      phone: "+8801700000002",
    },
  });

  await prisma.$disconnect();

  return {
    schoolA: { id: schoolA.id, slug: schoolA.slug },
    schoolB: { id: schoolB.id, slug: schoolB.slug },
    schoolQ: { id: schoolQ.id, slug: schoolQ.slug },
    adminA: { id: adminA.id, email: adminA.googleEmail!, schoolId: adminA.schoolId! },
    adminB: { id: adminB.id, email: adminB.googleEmail!, schoolId: adminB.schoolId! },
    adminQ: { id: adminQ.id, email: adminQ.googleEmail!, schoolId: adminQ.schoolId! },
    headTeacherA: { id: headTeacherA.id, email: headTeacherA.googleEmail!, schoolId: headTeacherA.schoolId! },
    headTeacherB: { id: headTeacherB.id, email: headTeacherB.googleEmail!, schoolId: headTeacherB.schoolId! },
    headTeacherQ: { id: headTeacherQ.id, email: headTeacherQ.googleEmail!, schoolId: headTeacherQ.schoolId! },
    teacherA: { id: teacherA.id, email: teacherA.googleEmail!, schoolId: teacherA.schoolId! },
    teacherB: { id: teacherB.id, email: teacherB.googleEmail!, schoolId: teacherB.schoolId! },
    teacherQ: { id: teacherQ.id, email: teacherQ.googleEmail!, schoolId: teacherQ.schoolId! },
    studentA: { id: studentA.id, studentId: studentA.studentIdNumber, schoolId: studentA.schoolId!, password: "STU-2025-0001" },
    studentB: { id: studentB.id, studentId: studentB.studentIdNumber, schoolId: studentB.schoolId!, password: "STU-2025-0002" },
    parentA: { id: parentA.id, phone: "+8801700000001", schoolId: parentA.schoolId! },
    parentB: { id: parentB.id, phone: "+8801700000002", schoolId: parentB.schoolId! },
  };
}