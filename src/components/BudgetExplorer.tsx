"use client";

import { useState } from "react";
import { AskResponse, SummaryData } from "@/lib/types";
import { STARTER_QUESTIONS } from "@/lib/constants";
import { ResultsPanel } from "@/components/ResultsPanel";
import { Dashboard } from "@/components/Dashboard";

interface Props {
  summary: SummaryData;
}

export function BudgetExplorer({ summary }: Props) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AskResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(q: string) {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    setQuestion(q);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      setResponse(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5">
          <p className="text-sm font-medium text-gold-600">Washington State Open Checkbook</p>
          <h1 className="mt-1 text-2xl font-semibold text-stone-900">
            Budget Explorer
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-stone-600">
            Ask plain-English questions about $63B in vendor payments (FY 2022–2023).
            Built for journalists and policy analysts — no SQL required.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <label htmlFor="question" className="block text-sm font-medium text-stone-700">
            What do you want to know?
          </label>
          <div className="mt-2 flex gap-3">
            <input
              id="question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && ask(question)}
              placeholder='e.g. "Who are the top 10 vendors for the Department of Transportation?"'
              className="flex-1 rounded-xl border border-stone-300 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-100"
            />
            <button
              onClick={() => ask(question)}
              disabled={loading || !question.trim()}
              className="rounded-xl bg-gold-600 px-6 py-3 font-medium text-white transition hover:bg-gold-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Searching…" : "Ask"}
            </button>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
              Try a starter question
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => ask(q)}
                  className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-left text-xs text-stone-700 transition hover:border-gold-300 hover:bg-gold-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
          )}
        </section>

        {response ? (
          <ResultsPanel response={response} />
        ) : (
          <Dashboard summary={summary} onAsk={ask} />
        )}
      </main>

      <footer className="border-t border-stone-200 py-6 text-center text-xs text-stone-500">
        Data: WA State Vendor Payments 2021–23 biennium · POC for Golden Analytics
      </footer>
    </div>
  );
}
