import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { z } from "zod";

const bodySchema = z.object({
  email: z.string().email(),
});

// POST /api/auth/admin/check-email
// Returns whether the given email is already registered as an admin.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid email" },
        { status: 400 },
      );
    }

    const { email } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { googleEmail: email },
      select: { role: true, deletedAt: true },
    });

    const registered =
      user !== null && user.role === "ADMIN" && user.deletedAt === null;

    return NextResponse.json({ registered });
  } catch {
    return NextResponse.json({ registered: false });
  }
}
