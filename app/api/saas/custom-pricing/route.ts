import { NextResponse } from "next/server";
import { getCustomPricingConfig } from "@/lib/saas-packages";

export async function GET() {
  const config = await getCustomPricingConfig();
  return NextResponse.json(config);
}
