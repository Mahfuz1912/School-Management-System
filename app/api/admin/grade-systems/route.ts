import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const systems = await prisma.gradeSystem.findMany({
      where: { schoolId: session.schoolId },
      orderBy: { type: "asc" },
      include: { rules: { orderBy: { minMarks: "asc" } } },
    });
    return NextResponse.json(systems);
  } catch (error) {
    console.error("GET /api/admin/grade-systems:", error);
    return NextResponse.json(
      { error: "Failed to fetch grade systems" },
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
    const { type, rules } = body as {
      type: string;
      rules: {
        letter: string;
        minMarks: number;
        maxMarks: number;
        gpaPoints?: number;
      }[];
    };

    if (!type) {
      return NextResponse.json({ error: "Type is required" }, { status: 400 });
    }

    if (!["CGPA", "GPA", "TOTAL_MARK"].includes(type)) {
      return NextResponse.json(
        { error: "Type must be CGPA, GPA, or TOTAL_MARK" },
        { status: 400 },
      );
    }

    const existing = await prisma.gradeSystem.findUnique({
      where: { schoolId_type: { schoolId, type } },
    });
    if (existing) {
      return NextResponse.json(
        { error: `A grade system for ${type} already exists` },
        { status: 409 },
      );
    }

    if (!rules?.length) {
      return NextResponse.json(
        { error: "At least one grade rule is required" },
        { status: 400 },
      );
    }

    const created = await prisma.gradeSystem.create({
      data: {
        schoolId,
        type,
        rules: {
          create: rules.map((r) => ({
            letter: r.letter,
            minMarks: r.minMarks,
            maxMarks: r.maxMarks,
            gpaPoints: r.gpaPoints ?? null,
          })),
        },
      },
      include: { rules: { orderBy: { minMarks: "asc" } } },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/grade-systems:", error);
    return NextResponse.json(
      { error: "Failed to create grade system" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const body = await request.json();
    const { id, rules } = body as {
      id: string;
      rules: {
        letter: string;
        minMarks: number;
        maxMarks: number;
        gpaPoints?: number;
      }[];
    };

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const existing = await prisma.gradeSystem.findFirst({
      where: { id, schoolId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Grade system not found" },
        { status: 404 },
      );
    }

    if (!rules?.length) {
      return NextResponse.json(
        { error: "At least one grade rule is required" },
        { status: 400 },
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.gradeRule.deleteMany({ where: { gradeSystemId: id } });
      await tx.gradeRule.createMany({
        data: rules.map((r) => ({
          gradeSystemId: id,
          letter: r.letter,
          minMarks: r.minMarks,
          maxMarks: r.maxMarks,
          gpaPoints: r.gpaPoints ?? null,
        })),
      });
      return tx.gradeSystem.findUnique({
        where: { id },
        include: { rules: { orderBy: { minMarks: "asc" } } },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/grade-systems:", error);
    return NextResponse.json(
      { error: "Failed to update grade system" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id } = body as { id: string };

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const existing = await prisma.gradeSystem.findFirst({
      where: { id, schoolId: session.schoolId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Grade system not found" },
        { status: 404 },
      );
    }

    await prisma.gradeSystem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/grade-systems:", error);
    return NextResponse.json(
      { error: "Failed to delete grade system" },
      { status: 500 },
    );
  }
}
