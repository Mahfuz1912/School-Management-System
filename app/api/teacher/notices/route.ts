import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "TEACHER" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const notices = await prisma.notice.findMany({
      where: {
        schoolId: session.schoolId,
        targetRole: { in: ["ALL", "STAFF", "TEACHER"] },
      },
      include: {
        postedByUser: {
          select: { fullName: true, googleEmail: true, role: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(
      notices.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        postedBy:
          n.postedByUser.fullName ?? n.postedByUser.googleEmail ?? "System",
        postedByRole: n.postedByUser.role,
        createdAt: n.createdAt,
      })),
    );
  } catch (error) {
    console.error("GET /api/teacher/notices:", error);
    return NextResponse.json({ error: "Failed to fetch notices" }, { status: 500 });
  }
}
