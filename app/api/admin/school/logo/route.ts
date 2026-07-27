import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabaseClient";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const school = await prisma.school.findFirst();
    if (!school) {
      return NextResponse.json(
        { error: "No school record found" },
        { status: 404 },
      );
    }

    const admin = getSupabaseAdmin();

    // Ensure bucket exists
    const { error: bucketError } =
      await admin.storage.getBucket("school-logos");
    if (bucketError) {
      await admin.storage.createBucket("school-logos", {
        public: true,
      });
    }

    const ext = file.name.split(".").pop() ?? "png";
    const filename = `logo-${school.id}-${Date.now()}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await admin.storage
      .from("school-logos")
      .upload(filename, buffer, { contentType: file.type });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload logo" },
        { status: 500 },
      );
    }

    const {
      data: { publicUrl },
    } = admin.storage.from("school-logos").getPublicUrl(filename);

    await prisma.school.update({
      where: { id: school.id },
      data: { logoUrl: publicUrl },
    });

    return NextResponse.json({ url: publicUrl });
  } catch (error) {
    console.error("POST /api/admin/school/logo:", error);
    return NextResponse.json(
      { error: "Failed to upload logo" },
      { status: 500 },
    );
  }
}
