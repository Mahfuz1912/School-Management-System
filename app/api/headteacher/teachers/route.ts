import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "HEADTEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() ?? undefined;
    const role = searchParams.get("role") ?? undefined;

    const where = {
      schoolId,
      deletedAt: null,
      role:
        role && (role === "TEACHER" || role === "HEADTEACHER")
          ? (role as "TEACHER" | "HEADTEACHER")
          : { in: ["TEACHER", "HEADTEACHER"] as ("TEACHER" | "HEADTEACHER")[] },
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" as const } },
          { googleEmail: { contains: search, mode: "insensitive" as const } },
          { phone: { contains: search, mode: "insensitive" as const } },
        ],
      }),
    };

    const teachers = await prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        phone: true,
        googleEmail: true,
        role: true,
        createdAt: true,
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
