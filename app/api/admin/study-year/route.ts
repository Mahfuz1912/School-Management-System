import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const years = await prisma.studyYear.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(years);
  } catch (error) {
    console.error("GET /api/admin/study-year:", error);
    return NextResponse.json(
      { error: "Failed to fetch study years" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { name, startDate, endDate, activate } = body as {
      name: string;
      startDate: string;
      endDate: string;
      activate?: boolean;
    };

    if (!name || !startDate || !endDate) {
      return NextResponse.json(
        { error: "Name, start date, and end date are required" },
        { status: 400 },
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end <= start) {
      return NextResponse.json(
        { error: "End date must be after start date" },
        { status: 400 },
      );
    }

    const created = await prisma.studyYear.create({
      data: {
        name,
        startDate: start,
        endDate: end,
        isCurrent: !!activate,
      },
    });

    if (activate) {
      await prisma.studyYear.updateMany({
        where: { id: { not: created.id } },
        data: { isCurrent: false },
      });

      await prisma.student.updateMany({
        where: { deletedAt: null },
        data: { renewed: false },
      });

      await prisma.teacherSubjectClass.deleteMany({});
    }

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/study-year:", error);
    return NextResponse.json(
      { error: "Failed to create study year" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, activate } = body as { id: string; activate: boolean };

    if (!id || !activate) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    await prisma.studyYear.updateMany({
      where: {},
      data: { isCurrent: false },
    });

    await prisma.studyYear.update({
      where: { id },
      data: { isCurrent: true },
    });

    await prisma.student.updateMany({
      where: { deletedAt: null },
      data: { renewed: false },
    });

    await prisma.teacherSubjectClass.deleteMany({});

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/admin/study-year:", error);
    return NextResponse.json(
      { error: "Failed to activate study year" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id } = body as { id: string };

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const year = await prisma.studyYear.findUnique({ where: { id } });
    if (!year) {
      return NextResponse.json(
        { error: "Study year not found" },
        { status: 404 },
      );
    }

    if (year.isCurrent) {
      return NextResponse.json(
        { error: "Cannot delete the current study year" },
        { status: 400 },
      );
    }

    await prisma.studyYear.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/study-year:", error);
    return NextResponse.json(
      { error: "Failed to delete study year" },
      { status: 500 },
    );
  }
}
