"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { QueryResult, QuerySpec } from "@/lib/types";

interface Props {
  spec: QuerySpec;
  result: QueryResult;
}

const fmt = (n: number) =>
  n >= 1e9
    ? `$${(n / 1e9).toFixed(1)}B`
    : n >= 1e6
      ? `$${(n / 1e6).toFixed(1)}M`
      : n >= 1e3
        ? `$${(n / 1e3).toFixed(0)}K`
        : `$${n.toFixed(0)}`;

const fmtFull = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

export function ChartView({ spec, result }: Props) {
  const { rows, columns } = result;

  if (rows.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-stone-500">
        No data to display
      </div>
    );
  }

  if (spec.chartType === "metric") {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {rows.map((row, i) => (
          <div key={i} className="rounded-xl bg-stone-50 p-4 text-center">
            <p className="text-xs uppercase text-stone-500">FY {row.year}</p>
            <p className="mt-1 text-2xl font-semibold text-stone-900">{fmtFull(Number(row.total))}</p>
            <p className="mt-1 text-xs text-stone-500">
              {Number(row.vendors).toLocaleString()} vendors · {Number(row.agencies)} agencies
            </p>
          </div>
        ))}
      </div>
    );
  }

  if (spec.chartType === "table") {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-left text-xs uppercase text-stone-500">
              {columns.map((c) => (
                <th key={c} className="px-3 py-2 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-stone-100 hover:bg-stone-50">
                {columns.map((c) => (
                  <td key={c} className="px-3 py-2 text-stone-700">
                    {c === "total" ? fmtFull(Number(row[c])) : String(row[c] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const chartData = rows.map((row) => ({
    label:
      String(row.name ?? row.year ?? row.month ?? "")
        .slice(0, 28) + (String(row.name ?? "").length > 28 ? "…" : ""),
    fullLabel: String(row.name ?? row.year ?? `M${row.month}`),
    value: Number(row.total),
    year: row.year,
    month: row.month,
  }));

  if (spec.chartType === "line") {
    return (
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#78716c" }}
            interval="preserveStartEnd"
          />
          <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#78716c" }} width={72} />
          <Tooltip
            formatter={(v: number) => [fmtFull(v), "Total"]}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel ?? ""}
          />
          <Line type="monotone" dataKey="value" stroke="#b45309" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(280, chartData.length * 36)}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
        <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11, fill: "#78716c" }} />
        <YAxis
          type="category"
          dataKey="label"
          tick={{ fontSize: 11, fill: "#78716c" }}
          width={160}
        />
        <Tooltip
          formatter={(v: number) => [fmtFull(v), "Total"]}
          labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel ?? ""}
        />
        <Bar dataKey="value" fill="#d97706" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
