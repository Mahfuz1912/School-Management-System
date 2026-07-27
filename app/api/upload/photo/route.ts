import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabaseClient";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files are allowed" },
        { status: 400 },
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size must be under 5 MB" },
        { status: 400 },
      );
    }

    const admin = getSupabaseAdmin();

    // Ensure bucket exists
    const { error: bucketError } =
      await admin.storage.getBucket("profile-photos");
    if (bucketError) {
      await admin.storage.createBucket("profile-photos", { public: true });
    }

    const ext = file.name.split(".").pop() ?? "png";
    const filename = `${session.userId}-${Date.now()}.${ext}`;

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

    // Update the correct record based on role
    if (session.role === "STUDENT") {
      await prisma.student.update({
        where: { id: session.userId },
        data: { photoUrl: publicUrl },
      });
    } else if (session.role === "ADMIN" || session.role === "TEACHER" || session.role === "HEADTEACHER") {
      await prisma.user.update({
        where: { id: session.userId },
        data: { photoUrl: publicUrl },
      });
    }

    // Admin can also upload for a specific student
    const targetStudentId = formData.get("studentId") as string | null;
    if (session.role === "ADMIN" && targetStudentId) {
      await prisma.student.update({
        where: { id: targetStudentId },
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
