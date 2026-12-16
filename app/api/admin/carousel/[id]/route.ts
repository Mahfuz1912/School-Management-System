import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { title, paragraph, order } = body as {
      title?: string;
      paragraph?: string;
      order?: number;
    };

    const data: Record<string, unknown> = {};
    if (title !== undefined) data.title = title;
    if (paragraph !== undefined) data.paragraph = paragraph;
    if (order !== undefined) data.order = order;

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 },
      );
    }

    const existing = await prisma.carouselSlide.findFirst({
      where: { id, schoolId: session.schoolId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Slide not found" }, { status: 404 });
    }

    const updated = await prisma.carouselSlide.update({
      where: { id: existing.id },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/admin/carousel/[id]:", error);
    return NextResponse.json(
      { error: "Failed to update slide" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const result = await prisma.carouselSlide.deleteMany({
      where: { id, schoolId: session.schoolId },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Slide not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/carousel/[id]:", error);
    return NextResponse.json(
      { error: "Failed to delete slide" },
      { status: 500 },
    );
  }
}
