import { logAiInteraction } from "./aiLogger";
import { findBestMatch } from "./queryEngine";
import { QuerySpec } from "./types";

function extractLimit(question: string): number {
  const match = question.match(/\btop\s+(\d+)\b/i) ?? question.match(/\b(\d+)\s+(?:biggest|largest|top)\b/i);
  return match ? Math.min(parseInt(match[1], 10), 50) : 10;
}

function extractYear(question: string): number | undefined {
  const match = question.match(/\b(2022|2023)\b/);
  return match ? parseInt(match[1], 10) : undefined;
}

function extractAgency(question: string, agencies: string[]): string | undefined {
  const lower = question.toLowerCase();

  const aliases: Record<string, string> = {
    "department of transportation": "Transportation, Department of",
    dot: "Transportation, Department of",
    "health care authority": "Health Care Authority",
    hca: "Health Care Authority",
    dshs: "Social and Health Services, Department of",
    "social and health services": "Social and Health Services, Department of",
    "office of financial management": "Office of Financial Management",
    ofm: "Office of Financial Management",
    wsp: "Washington State Patrol",
    "state patrol": "Washington State Patrol",
  };

  for (const [alias, canonical] of Object.entries(aliases)) {
    if (lower.includes(alias)) {
      const match = agencies.find((a) => a.toLowerCase().includes(canonical.toLowerCase().split(",")[0]));
      if (match) return match;
    }
  }

  for (const agency of agencies) {
    const shortName = agency.split(",")[0].trim();
    if (lower.includes(shortName.toLowerCase())) return agency;
  }

  const quoted = question.match(/"([^"]+)"/)?.[1];
  if (quoted) return findBestMatch(quoted, agencies);

  return undefined;
}

function extractVendor(question: string): string | undefined {
  const patterns = [
    /(?:vendor|company|contractor)\s+(?:named\s+)?["']?([^"'?]+?)["']?\s*(?:\?|$)/i,
    /(?:paid to|payments to)\s+["']?([^"'?]+?)["']?\s*(?:\?|$)/i,
    /how much.*?(?:to|for)\s+["']?([A-Z][^"'?]+?)["']?\s*\?/i,
  ];
  for (const p of patterns) {
    const m = question.match(p);
    if (m?.[1] && m[1].length > 2) return m[1].trim();
  }
  return undefined;
}

/**
 * Rule-based NL parser — fast, deterministic, no API key required.
 * Production would use LLM for ambiguous questions; this handles ~80% of journalist queries.
 */
export function parseQuestionRuleBased(question: string, agencies: string[], categories: string[]): QuerySpec {
  const lower = question.toLowerCase();
  const limit = extractLimit(question);
  const fy = extractYear(question);
  const agency = extractAgency(question, agencies);
  const vendor = extractVendor(question);

  if (/compare|versus|vs\.?|difference|change|between.*2022.*2023/i.test(question)) {
    return {
      intent: "year_comparison",
      chartType: "bar",
      title: "Spending: 2022 vs 2023",
      explanation: "Side-by-side comparison of total vendor payments by fiscal year.",
    };
  }

  if (/trend|over time|monthly|each month|timeline/i.test(question)) {
    return {
      intent: "monthly_trend",
      agency,
      chartType: "line",
      title: agency ? `Monthly spending: ${agency.split(",")[0]}` : "Monthly spending trends",
      explanation: "Payment totals grouped by fiscal month.",
    };
  }

  if (vendor || (/how much.*paid/i.test(question) && !/agency|agencies|department/i.test(question))) {
    return {
      intent: "vendor_search",
      vendor: vendor ?? question.replace(/how much|was|paid|to|for|\?/gi, "").trim(),
      limit,
      chartType: "table",
      title: `Payments matching "${vendor ?? "search"}"`,
      explanation: "Vendor payment records matching your search.",
    };
  }

  if (/vendor|contractor|supplier|who got|who received|paid the most/i.test(question)) {
    return {
      intent: "top_vendors",
      agency,
      category: findBestMatch(question, categories),
      fy,
      limit,
      chartType: "bar",
      title: agency
        ? `Top ${limit} vendors — ${agency.split(",")[0]}`
        : `Top ${limit} vendors statewide`,
      explanation: "Vendors ranked by total payment amount.",
    };
  }

  if (/categor|spending type|what kind|breakdown by type/i.test(question)) {
    return {
      intent: "category_spending",
      agency,
      fy,
      limit,
      chartType: "bar",
      title: agency ? `Spending categories — ${agency.split(",")[0]}` : "Spending by category",
      explanation: "Payments grouped by spending category.",
    };
  }

  if (/agency|agencies|department|which agency|who spent/i.test(question)) {
    return {
      intent: "agency_spending",
      fy,
      limit,
      chartType: "bar",
      title: fy ? `Top agencies in FY ${fy}` : "Top spending agencies",
      explanation: "State agencies ranked by total vendor payments.",
    };
  }

  if (/how much.*spend/i.test(question) && agency) {
    return {
      intent: "category_spending",
      agency,
      fy,
      limit: 8,
      chartType: "bar",
      title: `Where ${agency.split(",")[0]} spent its money`,
      explanation: "Breakdown of this agency's payments by category.",
    };
  }

  return {
    intent: "overview",
    chartType: "metric",
    title: "Washington State spending overview",
    explanation: "High-level summary of vendor payments in the 2021-23 biennium.",
  };
}

async function parseWithOpenAI(
  question: string,
  agencies: string[],
  categories: string[]
): Promise<QuerySpec | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const systemPrompt = `You translate plain-English questions about Washington State vendor payments into JSON query specs.
Available intents: top_vendors, agency_spending, category_spending, year_comparison, monthly_trend, vendor_search, overview.
Return ONLY valid JSON with keys: intent, limit, agency, category, vendor, fy, chartType, title, explanation.
Agencies (sample): ${agencies.slice(0, 20).join("; ")}
Categories (sample): ${categories.slice(0, 10).join("; ")}`;

  const input = { question, systemPromptLength: systemPrompt.length };

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: question },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    const spec = JSON.parse(content) as QuerySpec;

    logAiInteraction({
      component: "nlp-parser",
      input,
      output: { spec, model: "gpt-4o-mini", tokens: data.usage },
      source: "openai",
    });

    return spec;
  } catch (err) {
    logAiInteraction({
      component: "nlp-parser",
      input,
      output: { error: String(err) },
      source: "openai",
    });
    return null;
  }
}

export async function parseQuestion(
  question: string,
  agencies: string[],
  categories: string[]
): Promise<{ spec: QuerySpec; source: "rule-based" | "openai" | "hybrid" }> {
  const ruleSpec = parseQuestionRuleBased(question, agencies, categories);

  // Use OpenAI for ambiguous questions when API key is available
  const isAmbiguous =
    ruleSpec.intent === "overview" &&
    !/overview|summary|total|overall/i.test(question);

  if (isAmbiguous) {
    const aiSpec = await parseWithOpenAI(question, agencies, categories);
    if (aiSpec) {
      return { spec: aiSpec, source: "openai" };
    }
  }

  logAiInteraction({
    component: "nlp-parser",
    input: { question },
    output: { spec: ruleSpec },
    source: "rule-based",
  });

  return { spec: ruleSpec, source: "rule-based" };
}

export function generateNarrative(spec: QuerySpec, rows: Record<string, string | number>[]): string {
  if (rows.length === 0) {
    return "No matching payments found. Try broadening your question or check the agency name spelling.";
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

  switch (spec.intent) {
    case "top_vendors": {
      const top = rows[0];
      const total = rows.reduce((s, r) => s + Number(r.total), 0);
      return `The largest recipient is **${top.name}** at ${fmt(Number(top.total))}. These ${rows.length} vendors received a combined ${fmt(total)}.`;
    }
    case "agency_spending": {
      const top = rows[0];
      return `**${top.name}** leads with ${fmt(Number(top.total))} across ${Number(top.transactions ?? 0).toLocaleString()} payments.`;
    }
    case "year_comparison": {
      if (rows.length >= 2) {
        const [a, b] = rows.map((r) => Number(r.total));
        const pct = ((b - a) / a) * 100;
        const dir = pct >= 0 ? "increased" : "decreased";
        return `Spending ${dir} by ${Math.abs(pct).toFixed(1)}% from ${fmt(a)} (FY ${rows[0].year}) to ${fmt(b)} (FY ${rows[1].year}).`;
      }
      return `Total spending: ${fmt(Number(rows[0]?.total ?? 0))}.`;
    }
    case "category_spending": {
      const top = rows[0];
      return `The largest category is **${top.name}** at ${fmt(Number(top.total))}, representing the biggest share of payments in this view.`;
    }
    case "vendor_search": {
      const total = rows.reduce((s, r) => s + Number(r.total), 0);
      return `Found ${rows.length} matching record(s) totaling ${fmt(total)}.`;
    }
    default:
      return `Showing ${rows.length} result(s) for your question.`;
  }
}
