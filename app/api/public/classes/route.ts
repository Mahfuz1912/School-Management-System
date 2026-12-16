import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug")?.trim().toLowerCase();
    const schoolId = request.nextUrl.searchParams.get("schoolId")?.trim();

    if (!slug && !schoolId) {
      return NextResponse.json({ classes: [] });
    }

    const classes = await prisma.class.findMany({
      where: {
        deletedAt: null,
        ...(schoolId ? { schoolId } : { school: { slug } }),
      },
      include: {
        sections: { where: { deletedAt: null }, orderBy: { name: "asc" } },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        sections: c.sections.map((s) => ({ id: s.id, name: s.name })),
      })),
    });
  } catch (error) {
    console.error("GET /api/public/classes:", error);
    return NextResponse.json(
      { error: "Failed to fetch classes" },
      { status: 500 },
    );
  }
}
