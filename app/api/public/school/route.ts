import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isSchoolAccessible } from "@/lib/tenant";

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug")?.trim().toLowerCase();
    const eiin = request.nextUrl.searchParams.get("eiin")?.trim();

    if (slug || eiin) {
      const school = await prisma.school.findFirst({
        where: slug ? { slug } : { eiin },
        select: {
          id: true,
          slug: true,
          name: true,
          eiin: true,
          address: true,
          logoUrl: true,
          phone: true,
          email: true,
          website: true,
          principalName: true,
          motto: true,
          establishedYear: true,
          status: true,
          trialEndsAt: true,
        },
      });
      if (!school || !isSchoolAccessible(school).ok) {
        return NextResponse.json(null);
      }
      return NextResponse.json(school);
    }

    const schools = await prisma.school.findMany({
      where: {
        isPublicListed: true,
        status: { in: ["TRIAL", "ACTIVE"] },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        eiin: true,
        address: true,
        logoUrl: true,
        motto: true,
      },
      orderBy: { name: "asc" },
      take: 50,
    });

    return NextResponse.json({ schools });
  } catch (error) {
    console.error("GET /api/public/school:", error);
    return NextResponse.json(
      { error: "Failed to fetch school" },
      { status: 500 },
    );
  }
}
