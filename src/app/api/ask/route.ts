import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { logAiInteraction } from "@/lib/aiLogger";
import { generateNarrative, parseQuestion } from "@/lib/nlpParser";
import { executeQuery } from "@/lib/queryEngine";
import { AskResponse, SummaryData } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const { question } = await req.json();
    if (!question || typeof question !== "string") {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    const summaryPath = path.join(process.cwd(), "data", "summary.json");
    const summary: SummaryData = JSON.parse(fs.readFileSync(summaryPath, "utf-8"));

    const { spec, source } = await parseQuestion(
      question.trim(),
      summary.agencies,
      summary.categories
    );

    const result = executeQuery(spec, summary.agencies, summary.categories);
    const narrative = generateNarrative(spec, result.rows);

    const logEntry = logAiInteraction({
      component: "ask-endpoint",
      input: { question: question.trim() },
      output: {
        intent: spec.intent,
        rowCount: result.rows.length,
        parserSource: source,
        narrativeLength: narrative.length,
      },
      source,
    });

    const response: AskResponse = {
      question: question.trim(),
      spec,
      result,
      narrative,
      logId: logEntry.timestamp,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("[/api/ask]", err);
    return NextResponse.json(
      { error: "Something went wrong processing your question. Try rephrasing it." },
      { status: 500 }
    );
  }
}
