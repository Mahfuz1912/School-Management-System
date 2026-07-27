import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const school = await prisma.school.findFirst();
    return NextResponse.json(school ?? null);
  } catch (error) {
    console.error("GET /api/public/school:", error);
    return NextResponse.json(
      { error: "Failed to fetch school" },
      { status: 500 },
    );
  }
}
