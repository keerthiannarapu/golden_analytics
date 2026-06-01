import fs from "fs";
import path from "path";

export interface AiLogEntry {
  timestamp: string;
  component: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  source: "rule-based" | "openai" | "hybrid";
}

const LOG_DIR = path.join(process.cwd(), "logs");
const LOG_FILE = path.join(LOG_DIR, "ai-interactions.jsonl");

/**
 * Governance hook: every input to an intelligent component is logged.
 * POC uses append-only JSONL; production would ship to a durable audit store.
 */
export function logAiInteraction(entry: Omit<AiLogEntry, "timestamp">): AiLogEntry {
  const fullEntry: AiLogEntry = {
    ...entry,
    timestamp: new Date().toISOString(),
  };

  try {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
    }
    fs.appendFileSync(LOG_FILE, JSON.stringify(fullEntry) + "\n");
  } catch (err) {
    console.error("[AI Logger] Failed to write log:", err);
  }

  console.log("[AI Logger]", JSON.stringify(fullEntry));
  return fullEntry;
}

export function getRecentLogs(limit = 20): AiLogEntry[] {
  try {
    if (!fs.existsSync(LOG_FILE)) return [];
    const lines = fs.readFileSync(LOG_FILE, "utf-8").trim().split("\n").filter(Boolean);
    return lines.slice(-limit).map((line) => JSON.parse(line) as AiLogEntry);
  } catch {
    return [];
  }
}
