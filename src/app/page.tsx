import fs from "fs";
import path from "path";
import { BudgetExplorer } from "@/components/BudgetExplorer";
import { SummaryData } from "@/lib/types";

export default function Home() {
  const summaryPath = path.join(process.cwd(), "data", "summary.json");
  const summary: SummaryData = JSON.parse(fs.readFileSync(summaryPath, "utf-8"));

  return <BudgetExplorer summary={summary} />;
}
