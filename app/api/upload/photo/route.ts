import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  requireActiveStaffSession,
  requireActiveStudentSession,
} from "@/lib/tenant";
import { getSupabaseAdmin } from "@/lib/supabaseClient";
import { prisma } from "@/lib/db";
import { validateImageFile } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role === "STUDENT") {
    const studentAuth = await requireActiveStudentSession(session);
    if (!studentAuth.ok) return studentAuth.response;
  } else if (
    session.role === "ADMIN" ||
    session.role === "TEACHER" ||
    session.role === "HEADTEACHER"
  ) {
    const staffAuth = await requireActiveStaffSession(session, [
      "ADMIN",
      "TEACHER",
      "HEADTEACHER",
    ]);
    if (!staffAuth.ok) return staffAuth.response;
  } else if (session.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const validation = validateImageFile(file);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const admin = getSupabaseAdmin();

    // Ensure bucket exists
    const { error: bucketError } =
      await admin.storage.getBucket("profile-photos");
    if (bucketError) {
      await admin.storage.createBucket("profile-photos", { public: true });
    }

    const tenantFolder = session.schoolId ?? "platform";
    const filename = `${tenantFolder}/${session.userId}-${Date.now()}.${validation.ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await admin.storage
      .from("profile-photos")
      .upload(filename, buffer, { contentType: file.type, upsert: true });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload image" },
        { status: 500 },
      );
    }

    const {
      data: { publicUrl },
    } = admin.storage.from("profile-photos").getPublicUrl(filename);

    const targetStudentId =
      (formData.get("studentId") as string | null)?.trim() || null;

    if (session.role === "ADMIN" && session.schoolId && targetStudentId) {
      const targetStudent = await prisma.student.findFirst({
        where: {
          id: targetStudentId,
          schoolId: session.schoolId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!targetStudent) {
        return NextResponse.json(
          { error: "Student not found in your school" },
          { status: 404 },
        );
      }
      await prisma.student.update({
        where: { id: targetStudent.id },
        data: { photoUrl: publicUrl },
      });
    } else if (session.role === "STUDENT") {
      await prisma.student.update({
        where: { id: session.userId },
        data: { photoUrl: publicUrl },
      });
    } else if (
      session.role === "ADMIN" ||
      session.role === "TEACHER" ||
      session.role === "HEADTEACHER" ||
      session.role === "SUPER_ADMIN"
    ) {
      await prisma.user.update({
        where: { id: session.userId },
        data: { photoUrl: publicUrl },
      });
    }

    return NextResponse.json({ url: publicUrl });
  } catch (error) {
    console.error("POST /api/upload/photo:", error);
    return NextResponse.json(
      { error: "Failed to upload image" },
      { status: 500 },
    );
  }
}
