"use client";

import { SummaryData } from "@/lib/types";

interface Props {
  summary: SummaryData;
  onAsk: (q: string) => void;
}

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

export function Dashboard({ summary, onAsk }: Props) {
  return (
    <div className="mt-8 space-y-8">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total vendor payments" value={fmt(summary.grand_total)} />
        <StatCard label="Transactions" value={summary.total_transactions.toLocaleString()} />
        <StatCard label="Unique vendors" value={summary.unique_vendors.toLocaleString()} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RankedList
          title="Top agencies by spending"
          items={summary.top_agencies.slice(0, 8).map((a) => ({
            name: a.agency.split(",")[0],
            value: fmt(a.total),
          }))}
          onItemClick={(name) =>
            onAsk(`How much did ${name} spend? Show top categories`)
          }
        />
        <RankedList
          title="Top vendors statewide"
          items={summary.top_vendors.slice(0, 8).map((v) => ({
            name: v.vendor.slice(0, 40),
            value: fmt(v.total),
          }))}
          onItemClick={(name) => onAsk(`How much was paid to ${name}?`)}
        />
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-stone-900">FY 2022 vs 2023</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {summary.by_fy.map((fy) => (
            <button
              key={fy.fy}
              onClick={() => onAsk(`Which agencies spent the most in ${fy.fy}?`)}
              className="rounded-xl border border-stone-200 p-4 text-left transition hover:border-gold-300 hover:bg-gold-50"
            >
              <p className="text-sm font-medium text-stone-500">FY {fy.fy}</p>
              <p className="mt-1 text-xl font-semibold text-stone-900">{fmt(fy.total)}</p>
              <p className="mt-1 text-xs text-stone-500">{fy.transactions.toLocaleString()} transactions</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-stone-900">{value}</p>
    </div>
  );
}

function RankedList({
  title,
  items,
  onItemClick,
}: {
  title: string;
  items: { name: string; value: string }[];
  onItemClick: (name: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
      <ul className="mt-4 space-y-2">
        {items.map((item, i) => (
          <li key={i}>
            <button
              onClick={() => onItemClick(item.name)}
              className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm transition hover:bg-stone-50"
            >
              <span className="truncate text-stone-700">
                <span className="mr-2 font-medium text-stone-400">{i + 1}.</span>
                {item.name}
              </span>
              <span className="ml-3 shrink-0 font-medium text-stone-900">{item.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
