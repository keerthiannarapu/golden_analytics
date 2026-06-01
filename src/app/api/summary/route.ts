import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { SummaryData } from "@/lib/types";

export async function GET() {
  const summaryPath = path.join(process.cwd(), "data", "summary.json");
  const data: SummaryData = JSON.parse(fs.readFileSync(summaryPath, "utf-8"));
  return NextResponse.json(data);
}
