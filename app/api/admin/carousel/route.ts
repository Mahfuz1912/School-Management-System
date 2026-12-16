import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabaseClient";
import { validateImageFile } from "@/lib/utils";

export async function GET() {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const slides = await prisma.carouselSlide.findMany({
      where: { schoolId: session.schoolId },
      orderBy: { order: "asc" },
    });
    return NextResponse.json(slides);
  } catch (error) {
    console.error("GET /api/admin/carousel:", error);
    return NextResponse.json(
      { error: "Failed to fetch slides" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "ADMIN" || !session.schoolId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const schoolId = session.schoolId;

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const title = (formData.get("title") as string)?.trim();
    const paragraph = (formData.get("paragraph") as string)?.trim();
    const orderStr = (formData.get("order") as string) ?? "0";

    if (!file || !title || !paragraph) {
      return NextResponse.json(
        { error: "Image, title, and paragraph are required" },
        { status: 400 },
      );
    }

    const validation = validateImageFile(file);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const admin = getSupabaseAdmin();

    const { error: bucketError } =
      await admin.storage.getBucket("carousel-slides");
    if (bucketError) {
      await admin.storage.createBucket("carousel-slides", { public: true });
    }

    const filename = `${schoolId}/slide-${Date.now()}.${validation.ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await admin.storage
      .from("carousel-slides")
      .upload(filename, buffer, { contentType: file.type });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload image" },
        { status: 500 },
      );
    }

    const {
      data: { publicUrl },
    } = admin.storage.from("carousel-slides").getPublicUrl(filename);

    const slide = await prisma.carouselSlide.create({
      data: {
        schoolId,
        imageUrl: publicUrl,
        title,
        paragraph,
        order: parseInt(orderStr, 10) || 0,
      },
    });

    return NextResponse.json(slide, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/carousel:", error);
    return NextResponse.json(
      { error: "Failed to create slide" },
      { status: 500 },
    );
  }
}
