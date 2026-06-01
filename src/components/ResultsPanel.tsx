"use client";

import { useState } from "react";
import { AskResponse } from "@/lib/types";
import { ChartView } from "./ChartView";

interface Props {
  response: AskResponse;
}

export function ResultsPanel({ response }: Props) {
  const [showSql, setShowSql] = useState(false);
  const { spec, result, narrative, question } = response;

  return (
    <section className="mt-8 space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Your question</p>
        <p className="mt-1 text-lg font-medium text-stone-900">&ldquo;{question}&rdquo;</p>

        <div className="mt-4 rounded-xl bg-gold-50 px-4 py-3">
          <p className="text-sm leading-relaxed text-stone-800">
            {narrative.split("**").map((part, i) =>
              i % 2 === 1 ? <strong key={i}>{part}</strong> : part
            )}
          </p>
          <p className="mt-2 text-xs text-stone-500">{spec.explanation}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-900">{spec.title}</h2>
        <div className="mt-4">
          <ChartView spec={spec} result={result} />
        </div>
      </div>

      <details className="rounded-xl border border-stone-200 bg-white">
        <summary
          onClick={() => setShowSql(!showSql)}
          className="cursor-pointer px-4 py-3 text-sm text-stone-600 hover:text-stone-900"
        >
          Show technical details (SQL query)
        </summary>
        {showSql && (
          <pre className="overflow-x-auto border-t border-stone-100 bg-stone-50 px-4 py-3 text-xs text-stone-700">
            {result.sql}
          </pre>
        )}
      </details>
    </section>
  );
}
