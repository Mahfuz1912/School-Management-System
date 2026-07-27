import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSupabaseAdmin } from "@/lib/supabaseClient";

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const supabase = getSupabaseAdmin();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user?.phone) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const students = await prisma.student.findMany({
      where: {
        guardianPhoneNumber: user.phone,
        deletedAt: null,
      },
      select: {
        id: true,
        studentIdNumber: true,
        fullName: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
        admissionYear: true,
      },
      orderBy: { fullName: "asc" },
    });

    return NextResponse.json({
      students: students.map((s) => ({
        id: s.id,
        studentIdNumber: s.studentIdNumber,
        fullName: s.fullName,
        className: s.class.name,
        sectionName: s.section.name,
        admissionYear: s.admissionYear,
      })),
    });
  } catch (error) {
    console.error("GET /api/parent/students:", error);
    return NextResponse.json(
      { error: "Failed to fetch students" },
      { status: 500 },
    );
  }
}
