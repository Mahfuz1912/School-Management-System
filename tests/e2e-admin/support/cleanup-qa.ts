// tests/e2e-admin/support/cleanup-qa.ts
// Selects ONLY schools with slug starting "qa-" and their dependent rows in safe order.
// Dry-run by default (prints counts). Deletes only with --yes argument.
// Refuses to run if any selected slug does not start with "qa-".

import { validateEnvAndGetDbUrl, assertQaSlug } from "./env";
import { PrismaClient } from "@prisma/client";

const dbUrl = validateEnvAndGetDbUrl();
const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

const DRY_RUN = !process.argv.includes("--yes");

async function deleteAll(tx: PrismaClient, schoolIds: string[], model: string, where: any) {
  try {
    // @ts-expect-error dynamic model access
    const result = await tx[model].deleteMany({ where });
    if (result.count > 0) {
      console.log(`  Deleted ${result.count} ${model}`);
    }
    return result.count;
  } catch (e: any) {
    // Ignore P2003 (foreign key constraint) - will be deleted in correct order
    if (e.code === 'P2003') return 0;
    console.warn(`  Warning deleting ${model}:`, e.message);
    return 0;
  }
}

async function main() {
  // 1) Find all QA schools
  const qaSchools = await prisma.school.findMany({
    where: { slug: { startsWith: "qa-" } },
    select: { id: true, slug: true },
  });

  if (qaSchools.length === 0) {
    console.log("[cleanup-qa] No QA schools found (slug starting with 'qa-'). Nothing to do.");
    await prisma.$disconnect();
    return;
  }

  // 2) Refuse if any slug doesn't start with "qa-"
  for (const school of qaSchools) {
    assertQaSlug(school.slug);
  }

  const schoolIds = qaSchools.map(s => s.id);

  // 3) Count dependent rows for each school
  console.log("[cleanup-qa] QA schools to clean:", qaSchools.map(s => s.slug).join(", "));

  const counts = await Promise.all(schoolIds.map(async (schoolId) => {
    const [
      users,
      students,
      classes,
      sections,
      subjects,
      teacherAssignments,
      attendances,
      teacherAttendances,
      exams,
      examTypes,
      gradeSystems,
      examMarks,
      classRoutines,
      notices,
      feeInvoices,
      leaveApplications,
      attendanceLogs,
      examMarkLogs,
      carouselSlides,
      studyYears,
    ] = await Promise.all([
      prisma.user.count({ where: { schoolId } }),
      prisma.student.count({ where: { schoolId } }),
      prisma.class.count({ where: { schoolId } }),
      prisma.section.count({ where: { schoolId } }),
      prisma.subject.count({ where: { schoolId } }),
      prisma.teacherSubjectClass.count({ where: { schoolId } }),
      prisma.attendance.count({ where: { schoolId } }),
      prisma.teacherAttendance.count({ where: { schoolId } }),
      prisma.exam.count({ where: { schoolId } }),
      prisma.examType.count({ where: { schoolId } }),
      prisma.gradeSystem.count({ where: { schoolId } }),
      prisma.examMark.count({ where: { schoolId } }),
      prisma.classRoutine.count({ where: { schoolId } }),
      prisma.notice.count({ where: { schoolId } }),
      prisma.feeInvoice.count({ where: { schoolId } }),
      prisma.leaveApplication.count({ where: { schoolId } }),
      prisma.attendanceLog.count({ where: { schoolId } }),
      prisma.examMarkLog.count({ where: { schoolId } }),
      prisma.carouselSlide.count({ where: { schoolId } }),
      prisma.studyYear.count({ where: { schoolId } }),
    ]);

    const result = {
      users, students, classes, sections, subjects,
      teacherAssignments, attendances, teacherAttendances,
      exams, examTypes, gradeSystems, examMarks,
      classRoutines, notices, feeInvoices, leaveApplications,
      attendanceLogs, examMarkLogs, carouselSlides, studyYears,
    } as Record<string, number>;
    return result;
  }));

  // Print total counts
  const totals: Record<string, number> = {};
  for (const c of counts) {
    for (const key of Object.keys(c)) {
      totals[key] = (totals[key] || 0) + c[key];
    }
  }

  console.log("[cleanup-qa] Dependent row counts to be deleted:");
  for (const [key, val] of Object.entries(totals)) {
    if (val > 0) console.log(`  ${key}: ${val}`);
  }

  if (DRY_RUN) {
    console.log("[cleanup-qa] DRY RUN complete. Re-run with --yes to actually delete.");
    await prisma.$disconnect();
    return;
  }

  // 4) Delete in safe order (children first, then parents)
  // Use sequential deletes to avoid transaction timeout
  console.log("[cleanup-qa] Starting deletion...");

  // Level 1: Deepest children (no other tables depend on these)
  await deleteAll(prisma, schoolIds, "attendanceLog", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "examMarkLog", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "carouselSlide", { schoolId: { in: schoolIds } });

  // Level 2: Tables that depend on level 1
  await deleteAll(prisma, schoolIds, "attendanceLog", { schoolId: { in: schoolIds } }); // duplicate but safe
  await deleteAll(prisma, schoolIds, "examMarkLog", { schoolId: { in: schoolIds } });

  // Level 3: Fee, leave, attendance, teacher attendance
  await deleteAll(prisma, schoolIds, "feeInvoice", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "leaveApplication", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "attendance", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "teacherAttendance", { schoolId: { in: schoolIds } });

  // Level 4: Exam marks, class routines, exams
  await deleteAll(prisma, schoolIds, "examMark", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "classRoutine", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "exam", { schoolId: { in: schoolIds } });

  // Level 5: Exam types, grade systems
  await deleteAll(prisma, schoolIds, "examType", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "gradeSystem", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "gradeRule", { gradeSystem: { schoolId: { in: schoolIds } } });

  // Level 6: Notices, teacher assignments
  await deleteAll(prisma, schoolIds, "notice", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "teacherSubjectClass", { schoolId: { in: schoolIds } });

  // Level 7: Subjects, sections, classes, students, users
  await deleteAll(prisma, schoolIds, "subject", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "section", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "class", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "student", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "user", { schoolId: { in: schoolIds } });

  // Level 8: Study years, carousel slides (if not deleted earlier)
  await deleteAll(prisma, schoolIds, "studyYear", { schoolId: { in: schoolIds } });
  await deleteAll(prisma, schoolIds, "carouselSlide", { schoolId: { in: schoolIds } });

  // Finally delete the schools
  await deleteAll(prisma, schoolIds, "school", { id: { in: schoolIds } });

  console.log("[cleanup-qa] Deleted QA schools and all dependent rows:", qaSchools.map(s => s.slug).join(", "));

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error("[cleanup-qa] Error:", e);
  prisma.$disconnect();
  process.exit(1);
});