import Database from "better-sqlite3";
import path from "path";
import { QueryResult, QuerySpec } from "./types";

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!db) {
    const dbPath = path.join(process.cwd(), "data", "payments.db");
    db = new Database(dbPath, { readonly: true });
  }
  return db;
}

function findBestMatch(term: string, options: string[]): string | undefined {
  const lower = term.toLowerCase();
  const exact = options.find((o) => o.toLowerCase() === lower);
  if (exact) return exact;

  const contains = options.filter((o) => o.toLowerCase().includes(lower));
  if (contains.length === 1) return contains[0];

  const words = lower.split(/\s+/).filter((w) => w.length > 2);
  let best: { name: string; score: number } | null = null;
  for (const opt of options) {
    const optLower = opt.toLowerCase();
    const score = words.reduce((s, w) => s + (optLower.includes(w) ? 1 : 0), 0);
    if (score > 0 && (!best || score > best.score)) {
      best = { name: opt, score };
    }
  }
  return best?.name;
}

export function executeQuery(spec: QuerySpec, agencies: string[], categories: string[]): QueryResult {
  const database = getDb();
  const limit = spec.limit ?? 10;

  switch (spec.intent) {
    case "top_vendors": {
      let sql = `
        SELECT Vendor as name, SUM(Amount) as total
        FROM payments WHERE 1=1`;
      const params: (string | number)[] = [];
      if (spec.agency) {
        sql += ` AND Agency = ?`;
        params.push(spec.agency);
      }
      if (spec.category) {
        sql += ` AND Category = ?`;
        params.push(spec.category);
      }
      if (spec.fy) {
        sql += ` AND FY = ?`;
        params.push(spec.fy);
      }
      sql += ` GROUP BY Vendor ORDER BY total DESC LIMIT ?`;
      params.push(limit);

      const rows = database.prepare(sql).all(...params) as Record<string, string | number>[];
      return { columns: ["name", "total"], rows, sql: formatSql(sql, params) };
    }

    case "agency_spending": {
      const sql = `
        SELECT Agency as name, SUM(Amount) as total, COUNT(*) as transactions
        FROM payments
        ${spec.fy ? "WHERE FY = ?" : ""}
        GROUP BY Agency ORDER BY total DESC LIMIT ?`;
      const params: (string | number)[] = spec.fy ? [spec.fy, limit] : [limit];
      const rows = database.prepare(sql).all(...params) as Record<string, string | number>[];
      return { columns: ["name", "total", "transactions"], rows, sql: formatSql(sql, params) };
    }

    case "category_spending": {
      let sql = `
        SELECT Category as name, SUM(Amount) as total
        FROM payments WHERE 1=1`;
      const params: (string | number)[] = [];
      if (spec.agency) {
        sql += ` AND Agency = ?`;
        params.push(spec.agency);
      }
      if (spec.fy) {
        sql += ` AND FY = ?`;
        params.push(spec.fy);
      }
      sql += ` GROUP BY Category ORDER BY total DESC LIMIT ?`;
      params.push(limit);

      const rows = database.prepare(sql).all(...params) as Record<string, string | number>[];
      return { columns: ["name", "total"], rows, sql: formatSql(sql, params) };
    }

    case "year_comparison": {
      const sql = `
        SELECT FY as year, SUM(Amount) as total, COUNT(*) as transactions
        FROM payments GROUP BY FY ORDER BY year`;
      const rows = database.prepare(sql).all() as Record<string, string | number>[];
      return { columns: ["year", "total", "transactions"], rows, sql };
    }

    case "monthly_trend": {
      let sql = `
        SELECT FY as year, FMonth as month, SUM(Amount) as total
        FROM payments WHERE 1=1`;
      const params: (string | number)[] = [];
      if (spec.agency) {
        sql += ` AND Agency = ?`;
        params.push(spec.agency);
      }
      sql += ` GROUP BY FY, FMonth ORDER BY year, month`;
      const rows = database.prepare(sql).all(...params) as Record<string, string | number>[];
      return { columns: ["year", "month", "total"], rows, sql: formatSql(sql, params) };
    }

    case "vendor_search": {
      const vendor = spec.vendor ?? "";
      const sql = `
        SELECT Vendor as name, Agency as agency, Category as category,
               FY as year, SUM(Amount) as total, COUNT(*) as payments
        FROM payments
        WHERE Vendor LIKE ?
        GROUP BY Vendor, Agency, Category, FY
        ORDER BY total DESC LIMIT ?`;
      const rows = database
        .prepare(sql)
        .all(`%${vendor}%`, limit) as Record<string, string | number>[];
      return { columns: ["name", "agency", "category", "year", "total", "payments"], rows, sql: formatSql(sql, [`%${vendor}%`, limit]) };
    }

    case "overview":
    default: {
      const sql = `
        SELECT FY as year, COUNT(DISTINCT Agency) as agencies,
               COUNT(DISTINCT Vendor) as vendors, SUM(Amount) as total
        FROM payments GROUP BY FY ORDER BY year`;
      const rows = database.prepare(sql).all() as Record<string, string | number>[];
      return { columns: ["year", "agencies", "vendors", "total"], rows, sql };
    }
  }
}

function formatSql(sql: string, params: (string | number)[]): string {
  let i = 0;
  return sql.replace(/\?/g, () => {
    const p = params[i++];
    return typeof p === "string" ? `'${p.replace(/'/g, "''")}'` : String(p);
  });
}

export { findBestMatch };
