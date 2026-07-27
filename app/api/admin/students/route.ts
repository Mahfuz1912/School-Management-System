import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { hash } from "bcryptjs";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)),
    );
    const search = searchParams.get("search") ?? undefined;
    const classId = searchParams.get("classId") ?? undefined;
    const sectionId = searchParams.get("sectionId") ?? undefined;

    const where = {
      deletedAt: null,
      ...(classId && { classId }),
      ...(sectionId && { sectionId }),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: "insensitive" as const } },
          {
            studentIdNumber: { contains: search, mode: "insensitive" as const },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      prisma.student.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { class: true, section: true },
      }),
      prisma.student.count({ where }),
    ]);

    return NextResponse.json({
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("GET /api/admin/students:", error);
    return NextResponse.json(
      { error: "Failed to fetch students" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      fullName,
      classId,
      sectionId,
      guardianPhoneNumber,
      admissionYear,
      fatherName,
      motherName,
      dateOfBirth,
      bloodGroup,
      gender,
      phone,
      address,
      classRoll,
    } = body as {
      fullName: string;
      classId: string;
      sectionId: string;
      guardianPhoneNumber: string;
      admissionYear: number;
      fatherName?: string;
      motherName?: string;
      dateOfBirth?: string;
      bloodGroup?: string;
      gender?: string;
      phone?: string;
      address?: string;
      classRoll?: number;
    };

    if (
      !fullName ||
      !classId ||
      !sectionId ||
      !guardianPhoneNumber ||
      !admissionYear
    ) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 },
      );
    }

    const yearPrefix = `STU-${admissionYear}`;
    const lastStudent = await prisma.student.findFirst({
      where: { studentIdNumber: { startsWith: yearPrefix } },
      orderBy: { studentIdNumber: "desc" },
    });

    let sequence = 1;
    if (lastStudent) {
      const lastSeq = parseInt(
        lastStudent.studentIdNumber.split("-").pop() ?? "0",
        10,
      );
      sequence = lastSeq + 1;
    }

    const studentIdNumber = `${yearPrefix}-${String(sequence).padStart(4, "0")}`;
    const initialPassword = studentIdNumber;
    const passwordHash = await hash(initialPassword, 12);

    const currentYear = await prisma.studyYear.findFirst({
      where: { isCurrent: true },
    });

    const created = await prisma.student.create({
      data: {
        fullName,
        classId,
        sectionId,
        guardianPhoneNumber,
        admissionYear,
        studentIdNumber,
        passwordHash,
        fatherName: fatherName || null,
        motherName: motherName || null,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        bloodGroup: bloodGroup || null,
        gender: gender || null,
        phone: phone || null,
        address: address || null,
        classRoll: classRoll ?? null,
        yearId: currentYear?.id ?? null,
      },
      include: { class: true, section: true, studyYear: true },
    });

    return NextResponse.json({ ...created, initialPassword }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/students:", error);
    return NextResponse.json(
      { error: "Failed to enroll student" },
      { status: 500 },
    );
  }
}
