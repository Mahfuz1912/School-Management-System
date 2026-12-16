import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { parseTimeOnlyUtc } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId") ?? undefined;
    const sectionId = searchParams.get("sectionId") ?? undefined;
    const dayOfWeek = searchParams.get("dayOfWeek");

    const where: Record<string, unknown> = { schoolId };
    if (classId) where.classId = classId;
    if (sectionId) where.sectionId = sectionId;
    if (dayOfWeek !== null && dayOfWeek !== undefined && dayOfWeek !== "") {
      where.dayOfWeek = parseInt(dayOfWeek, 10);
    }

    const routines = await prisma.classRoutine.findMany({
      where,
      include: { class: true, section: true, subject: true, teacher: true },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });

    return NextResponse.json(
      routines.map((r) => ({
        id: r.id,
        classId: r.classId,
        sectionId: r.sectionId,
        className: r.class.name,
        sectionName: r.section.name,
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        subjectId: r.subjectId,
        subjectName: r.subject.name,
        teacherId: r.teacherId,
        teacherName: r.teacher.fullName || r.teacher.googleEmail || "—",
      })),
    );
  } catch (error) {
    console.error("GET /api/admin/routine:", error);
    return NextResponse.json(
      { error: "Failed to fetch routine" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const body = await request.json();
    const {
      classId,
      sectionId,
      dayOfWeek,
      startTime,
      endTime,
      subjectId,
      teacherId,
    } = body as {
      classId: string;
      sectionId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      subjectId: string;
      teacherId: string;
    };

    if (
      !classId ||
      !sectionId ||
      dayOfWeek === undefined ||
      !startTime ||
      !endTime ||
      !subjectId ||
      !teacherId
    ) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 },
      );
    }

    if (dayOfWeek < 0 || dayOfWeek > 6) {
      return NextResponse.json(
        { error: "dayOfWeek must be 0-6 (Sun-Sat)" },
        { status: 400 },
      );
    }

    const startTimeDate = parseTimeOnlyUtc(startTime);
    const endTimeDate = parseTimeOnlyUtc(endTime);
    if (!startTimeDate || !endTimeDate) {
      return NextResponse.json(
        { error: "Invalid time format. Expected HH:mm" },
        { status: 400 },
      );
    }

    if (startTimeDate >= endTimeDate) {
      return NextResponse.json(
        { error: "End time must be after start time" },
        { status: 400 },
      );
    }

    const [section, subject, teacher] = await Promise.all([
      prisma.section.findFirst({
        where: { id: sectionId, classId, schoolId, deletedAt: null },
        select: { id: true },
      }),
      prisma.subject.findFirst({
        where: { id: subjectId, classId, schoolId },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: { id: teacherId, schoolId, deletedAt: null },
        select: { id: true },
      }),
    ]);

    if (!section || !subject || !teacher) {
      return NextResponse.json(
        { error: "Class, section, subject, or teacher not found in this school" },
        { status: 400 },
      );
    }

    const teacherRangeOverlap = await prisma.classRoutine.findFirst({
      where: {
        schoolId,
        teacherId,
        dayOfWeek,
        startTime: { lt: endTimeDate },
        endTime: { gt: startTimeDate },
      },
      include: { class: true, section: true },
    });

    if (teacherRangeOverlap) {
      return NextResponse.json(
        {
          error: `Teacher already has a class (${teacherRangeOverlap.class.name} - ${teacherRangeOverlap.section.name}) that overlaps with this time range`,
        },
        { status: 409 },
      );
    }

    const classRangeOverlap = await prisma.classRoutine.findFirst({
      where: {
        schoolId,
        classId,
        sectionId,
        dayOfWeek,
        startTime: { lt: endTimeDate },
        endTime: { gt: startTimeDate },
      },
    });

    if (classRangeOverlap) {
      return NextResponse.json(
        {
          error:
            "This class/section already has a period that overlaps this time range",
        },
        { status: 409 },
      );
    }

    const created = await prisma.classRoutine.create({
      data: {
        schoolId,
        classId,
        sectionId,
        dayOfWeek,
        startTime: startTimeDate,
        endTime: endTimeDate,
        subjectId,
        teacherId,
      },
      include: { class: true, section: true, subject: true, teacher: true },
    });

    return NextResponse.json(
      {
        id: created.id,
        classId: created.classId,
        sectionId: created.sectionId,
        className: created.class.name,
        sectionName: created.section.name,
        dayOfWeek: created.dayOfWeek,
        startTime: created.startTime,
        endTime: created.endTime,
        subjectId: created.subjectId,
        subjectName: created.subject.name,
        teacherId: created.teacherId,
        teacherName:
          created.teacher.fullName || created.teacher.googleEmail || "—",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/admin/routine:", error);
    return NextResponse.json(
      { error: "Failed to create routine entry" },
      { status: 500 },
    );
  }
}
