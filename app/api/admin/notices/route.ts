import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { z } from "zod";

const noticeSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  body: z.string().trim().min(1, "Body is required"),
  targetRole: z.enum(["ALL", "STAFF", "TEACHER", "STUDENT"]).default("ALL"),
});

const AUTHORIZED_ROLES = ["ADMIN", "HEADTEACHER"] as const;

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (
    !session ||
    !session.schoolId ||
    !AUTHORIZED_ROLES.includes(session.role as (typeof AUTHORIZED_ROLES)[number])
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );

    const [data, total] = await Promise.all([
      prisma.notice.findMany({
        where: { schoolId },
        include: {
          postedByUser: {
            select: { fullName: true, googleEmail: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notice.count({ where: { schoolId } }),
    ]);

    return NextResponse.json({
      data: data.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        targetRole: n.targetRole,
        postedBy:
          n.postedByUser.fullName ?? n.postedByUser.googleEmail ?? "System",
        postedByRole: n.postedByUser.role,
        createdAt: n.createdAt,
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/notices:", error);
    return NextResponse.json(
      { error: "Failed to fetch notices" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (
    !session ||
    !session.schoolId ||
    !AUTHORIZED_ROLES.includes(session.role as (typeof AUTHORIZED_ROLES)[number])
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const schoolId = session.schoolId;

  try {
    const parsed = noticeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Title and body are required",
        },
        { status: 400 },
      );
    }
    const { title, body: noticeBody, targetRole } = parsed.data;

    const notice = await prisma.notice.create({
      data: {
        schoolId,
        title: title.trim(),
        body: noticeBody.trim(),
        targetRole,
        postedByUserId: session.userId,
      },
      include: {
        postedByUser: {
          select: { fullName: true, googleEmail: true, role: true },
        },
      },
    });

    return NextResponse.json({
      id: notice.id,
      title: notice.title,
      body: notice.body,
      targetRole: notice.targetRole,
      postedBy:
        notice.postedByUser.fullName ??
        notice.postedByUser.googleEmail ??
        "System",
      postedByRole: notice.postedByUser.role,
      createdAt: notice.createdAt,
    });
  } catch (error) {
    console.error("POST /api/admin/notices:", error);
    return NextResponse.json(
      { error: "Failed to create notice" },
      { status: 500 },
    );
  }
}
