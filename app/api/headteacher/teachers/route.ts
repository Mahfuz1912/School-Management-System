import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") ?? undefined;
    const role = searchParams.get("role") ?? undefined;

    const where = {
      deletedAt: null,
      role:
        role && (role === "TEACHER" || role === "HEADTEACHER")
          ? (role as "TEACHER" | "HEADTEACHER")
          : undefined,
      ...(search && {
        googleEmail: { contains: search, mode: "insensitive" as const },
      }),
    };

    const teachers = await prisma.user.findMany({
      where,
      include: {
        classesTaught: {
          include: {
            subject: true,
            class: true,
            section: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(teachers);
  } catch (error) {
    console.error("GET /api/headteacher/teachers:", error);
    return NextResponse.json(
      { error: "Failed to fetch teachers" },
      { status: 500 },
    );
  }
}
