import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId") ?? undefined;
    const sectionId = searchParams.get("sectionId") ?? undefined;
    const dayOfWeek = searchParams.get("dayOfWeek");

    const where: Record<string, unknown> = {};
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

    return NextResponse.json(routines.map((r) => ({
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
      teacherName: r.teacher.googleEmail ?? "—",
    })));
  } catch (error) {
    console.error("GET /api/admin/routine:", error);
    return NextResponse.json({ error: "Failed to fetch routine" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { classId, sectionId, dayOfWeek, startTime, endTime, subjectId, teacherId } = body as {
      classId: string;
      sectionId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      subjectId: string;
      teacherId: string;
    };

    if (!classId || !sectionId || dayOfWeek === undefined || !startTime || !endTime || !subjectId || !teacherId) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    if (dayOfWeek < 0 || dayOfWeek > 6) {
      return NextResponse.json({ error: "dayOfWeek must be 0-6 (Sun-Sat)" }, { status: 400 });
    }

    if (startTime >= endTime) {
      return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
    }

    // Overlap check 1: Same class/section already has a period at this time
    const classOverlap = await prisma.classRoutine.findFirst({
      where: {
        classId,
        sectionId,
        dayOfWeek,
        startTime,
      },
    });

    if (classOverlap) {
      return NextResponse.json(
        { error: "This class/section already has a period at this time slot" },
        { status: 409 },
      );
    }

    // Overlap check 2: Teacher is already scheduled elsewhere at this time
    const teacherOverlap = await prisma.classRoutine.findFirst({
      where: {
        teacherId,
        dayOfWeek,
        startTime,
      },
      include: { class: true, section: true },
    });

    if (teacherOverlap) {
      return NextResponse.json(
        {
          error: `Teacher is already scheduled for ${teacherOverlap.class.name} - ${teacherOverlap.section.name} at this time`,
        },
        { status: 409 },
      );
    }

    // Overlap check 3: Teacher already has a class that overlaps this time range
    // (e.g., existing class 08:00-09:00 conflicts with new 08:30-09:30)
    const teacherRangeOverlap = await prisma.classRoutine.findFirst({
      where: {
        teacherId,
        dayOfWeek,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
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

    // Class range overlap check
    const classRangeOverlap = await prisma.classRoutine.findFirst({
      where: {
        classId,
        sectionId,
        dayOfWeek,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });

    if (classRangeOverlap) {
      return NextResponse.json(
        { error: "This class/section already has a period that overlaps this time range" },
        { status: 409 },
      );
    }

    const created = await prisma.classRoutine.create({
      data: {
        classId,
        sectionId,
        dayOfWeek,
        startTime: new Date(`1970-01-01T${startTime}`),
        endTime: new Date(`1970-01-01T${endTime}`),
        subjectId,
        teacherId,
      },
      include: { class: true, section: true, subject: true, teacher: true },
    });

    return NextResponse.json({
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
      teacherName: created.teacher.googleEmail ?? "—",
    }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/routine:", error);
    return NextResponse.json({ error: "Failed to create routine entry" }, { status: 500 });
  }
}
