export type ChartType = "bar" | "line" | "table" | "metric";

export interface QuerySpec {
  intent:
    | "top_vendors"
    | "agency_spending"
    | "category_spending"
    | "year_comparison"
    | "monthly_trend"
    | "vendor_search"
    | "overview";
  limit?: number;
  agency?: string;
  category?: string;
  vendor?: string;
  fy?: number;
  chartType: ChartType;
  title: string;
  explanation: string;
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, string | number>[];
  sql: string;
}

export interface AskResponse {
  question: string;
  spec: QuerySpec;
  result: QueryResult;
  narrative: string;
  logId: string;
}

export interface SummaryData {
  by_fy: { fy: number; total: number; transactions: number }[];
  top_agencies: { agency: string; total: number }[];
  top_categories: { category: string; total: number }[];
  top_vendors: { vendor: string; total: number }[];
  monthly_trends: { fy: number; month: number; total: number }[];
  agencies: string[];
  categories: string[];
  grand_total: number;
  total_transactions: number;
  unique_vendors: number;
}
