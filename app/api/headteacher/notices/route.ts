import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

const AUTHORIZED_ROLES = ["ADMIN", "HEADTEACHER"] as const;

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || !AUTHORIZED_ROLES.includes(session.role as (typeof AUTHORIZED_ROLES)[number])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)));

    const [data, total] = await Promise.all([
      prisma.notice.findMany({
        include: { postedByUser: { select: { googleEmail: true, role: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notice.count(),
    ]);

    return NextResponse.json({
      data: data.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        postedBy: n.postedByUser.googleEmail ?? "System",
        postedByRole: n.postedByUser.role,
        createdAt: n.createdAt,
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/headteacher/notices:", error);
    return NextResponse.json({ error: "Failed to fetch notices" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || !AUTHORIZED_ROLES.includes(session.role as (typeof AUTHORIZED_ROLES)[number])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { title, body: noticeBody } = body as { title: string; body: string };

    if (!title?.trim() || !noticeBody?.trim()) {
      return NextResponse.json(
        { error: "Title and body are required" },
        { status: 400 },
      );
    }

    const notice = await prisma.notice.create({
      data: {
        title: title.trim(),
        body: noticeBody.trim(),
        postedByUserId: session.userId,
      },
      include: { postedByUser: { select: { googleEmail: true, role: true } } },
    });

    return NextResponse.json({
      id: notice.id,
      title: notice.title,
      body: notice.body,
      postedBy: notice.postedByUser.googleEmail ?? "System",
      postedByRole: notice.postedByUser.role,
      createdAt: notice.createdAt,
    }, { status: 201 });
  } catch (error) {
    console.error("POST /api/headteacher/notices:", error);
    return NextResponse.json({ error: "Failed to create notice" }, { status: 500 });
  }
}
