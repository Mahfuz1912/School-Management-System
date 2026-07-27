import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const classes = await prisma.class.findMany({
      where: { deletedAt: null },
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
