import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const student = await prisma.student.findUnique({
      where: { id: session.userId },
      include: { class: true, section: true },
    });

    if (!student) {
      return NextResponse.json(
        { error: "Student not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      fullName: student.fullName,
      studentIdNumber: student.studentIdNumber,
      className: student.class.name,
      sectionName: student.section.name,
      admissionYear: student.admissionYear,
      guardianPhoneNumber: student.guardianPhoneNumber,
      fatherName: student.fatherName,
      motherName: student.motherName,
      dateOfBirth: student.dateOfBirth,
      bloodGroup: student.bloodGroup,
      gender: student.gender,
      phone: student.phone,
      address: student.address,
      photoUrl: student.photoUrl,
      createdAt: student.createdAt,
    });
  } catch (error) {
    console.error("GET /api/student/me:", error);
    return NextResponse.json(
      { error: "Failed to fetch student profile" },
      { status: 500 },
    );
  }
}
