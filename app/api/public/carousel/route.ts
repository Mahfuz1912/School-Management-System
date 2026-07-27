import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const slides = await prisma.carouselSlide.findMany({
      orderBy: { order: "asc" },
    });
    return NextResponse.json(slides);
  } catch (error) {
    console.error("GET /api/public/carousel:", error);
    return NextResponse.json(
      { error: "Failed to fetch carousel" },
      { status: 500 },
    );
  }
}
