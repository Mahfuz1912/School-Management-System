import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  getAuthenticatedParentPhone,
  getPhoneVariants,
} from "@/lib/parent-auth";

export async function GET(request: NextRequest) {
  try {
    const phone = await getAuthenticatedParentPhone(request);
    if (!phone) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const session = await getSession();
    const phoneVariants = getPhoneVariants(phone);

    let schoolIds: string[] = [];
    if (session?.role === "PARENT" && session.schoolId) {
      schoolIds = [session.schoolId];
    } else {
      const children = await prisma.student.findMany({
        where: {
          guardianPhoneNumber: { in: phoneVariants },
          deletedAt: null,
        },
        select: { schoolId: true },
        distinct: ["schoolId"],
      });
      schoolIds = children.map((c) => c.schoolId);
    }

    if (schoolIds.length === 0) {
      return NextResponse.json([]);
    }

    const notices = await prisma.notice.findMany({
      where: {
        schoolId: { in: schoolIds },
        targetRole: { in: ["ALL", "STUDENT"] },
      },
      include: {
        school: { select: { name: true } },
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
        targetRole: n.targetRole,
        schoolName: n.school.name,
        postedBy:
          n.postedByUser.fullName ?? n.postedByUser.googleEmail ?? "System",
        postedByRole: n.postedByUser.role,
        createdAt: n.createdAt,
      })),
    );
  } catch (error) {
    console.error("GET /api/parent/notices:", error);
    return NextResponse.json(
      { error: "Failed to fetch notices" },
      { status: 500 },
    );
  }
}
