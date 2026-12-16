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
    const schoolSlugParam = request.nextUrl.searchParams.get("slug")?.trim();
    const phoneVariants = getPhoneVariants(phone);

    const students = await prisma.student.findMany({
      where: {
        guardianPhoneNumber: { in: phoneVariants },
        deletedAt: null,
        ...(session?.role === "PARENT" && session.schoolId
          ? { schoolId: session.schoolId }
          : schoolSlugParam
            ? { school: { slug: schoolSlugParam.toLowerCase() } }
            : {}),
      },
      select: {
        id: true,
        studentIdNumber: true,
        fullName: true,
        photoUrl: true,
        fatherName: true,
        motherName: true,
        bloodGroup: true,
        school: { select: { id: true, name: true, slug: true } },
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
        photoUrl: s.photoUrl,
        fatherName: s.fatherName,
        motherName: s.motherName,
        bloodGroup: s.bloodGroup,
        schoolName: s.school.name,
        schoolSlug: s.school.slug,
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
