import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireActiveStaffSession } from "@/lib/tenant";
import { getSupabaseAdmin } from "@/lib/supabaseClient";
import { validateImageFile } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const auth = await requireActiveStaffSession(await getSession(), ["ADMIN"]);
  if (!auth.ok) return auth.response;
  const schoolId = auth.schoolId;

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

    const school = await prisma.school.findUnique({
      where: { id: schoolId },
    });
    if (!school) {
      return NextResponse.json(
        { error: "No school record found" },
        { status: 404 },
      );
    }

    const admin = getSupabaseAdmin();

    const { error: bucketError } =
      await admin.storage.getBucket("school-logos");
    if (bucketError) {
      await admin.storage.createBucket("school-logos", {
        public: true,
      });
    }

    const filename = `${school.id}/logo-${Date.now()}.${validation.ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await admin.storage
      .from("school-logos")
      .upload(filename, buffer, { contentType: file.type, upsert: true });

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
