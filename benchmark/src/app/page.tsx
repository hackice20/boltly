/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";

type SupportedLanguage = "ts" | "tsx" | "html" | "css";

type EvalResult = {
  provider: string;
  model: string;
  score: number | null;
  reason: string;
  raw?: string;
  error?: string;
};

export default function Home() {
  const [language, setLanguage] = useState<SupportedLanguage>("ts");
  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [results, setResults] = useState<EvalResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResults(null);

    if (!code.trim()) {
      setError("Please paste some code to evaluate.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code, language }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string; details?: string }
          | null;
        const message =
          data?.error ??
          data?.details ??
          `Request failed with status ${response.status}`;
        throw new Error(message);
      }

      const data = (await response.json()) as { results: EvalResult[] };
      setResults(data.results);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to evaluate code snippet.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0f1419] text-[#f0f3f4]">
      <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-8 sm:px-8 lg:px-10">
        <header className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              LLM Code Benchmark
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#c3c8ce] sm:text-base">
              Paste a{" "}
              <span className="font-semibold text-[#f0f3f4]">
                TS / TSX / HTML / CSS
              </span>{" "}
              snippet and compare how different models rate its quality on a
              0–10 scale.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#1b242f] bg-[#111820] px-4 py-2 text-xs text-[#c3c8ce] shadow-sm backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Multi-LLM benchmark
          </div>
        </header>

        <section className="flex flex-1 flex-col gap-6">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col rounded-2xl border border-[#1b242f] bg-[#111820] p-4 shadow-xl shadow-black/60 sm:p-6"
          >
            <div className="mb-4 flex flex-col justify-between gap-3 sm:mb-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h2 className="text-sm font-medium text-[#f0f3f4] sm:text-base">
                  Paste your snippet
                </h2>
                <p className="text-xs text-[#7b848f] sm:text-[13px]">
                  Keep it focused on one function or component for the clearest
                  signal.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-full border border-[#1b242f] bg-[#0f1419] px-3 py-1.5 text-xs text-[#e1e5ea]">
                <span className="text-[#7b848f]">Language</span>
                <select
                  value={language}
                  onChange={(event) =>
                    setLanguage(event.target.value as SupportedLanguage)
                  }
                  className="bg-transparent text-xs font-medium text-[#f0f3f4] outline-none"
                >
                  <option value="ts">TypeScript (.ts)</option>
                  <option value="tsx">TSX / React (.tsx)</option>
                  <option value="html">HTML</option>
                  <option value="css">CSS</option>
                </select>
              </label>
            </div>

            <div className="relative flex-1">
              <textarea
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="// Paste your code snippet here"
                className="h-72 w-full resize-none rounded-xl border border-[#1b242f] bg-[#05080c] px-3 py-3 text-xs font-mono text-[#f0f3f4] shadow-inner shadow-black/60 outline-none ring-0 transition focus:border-[#f0f3f4]/60 focus:outline-none focus:ring-2 focus:ring-[#f0f3f4]/25 sm:h-80 sm:text-[13px]"
              />
              <div className="pointer-events-none absolute inset-x-3 bottom-2 flex justify-between text-[10px] text-[#7b848f]">
                <span>{code.length} chars</span>
                <span>Code is never stored</span>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:mt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center rounded-full bg-[#f0f3f4] px-6 py-2.5 text-sm font-medium text-[#0f1419] shadow-lg shadow-black/40 transition hover:bg-white disabled:cursor-not-allowed disabled:bg-[#7b848f] disabled:text-[#111820] disabled:shadow-none"
              >
                {isSubmitting ? "Benchmarking…" : "Run benchmark"}
              </button>
              <p className="text-[11px] text-[#7b848f]">
                We call multiple providers:{" "}
                <span className="font-medium text-[#f0f3f4]">Groq</span>,{" "}
                <span className="font-medium text-[#f0f3f4]">Claude</span>, and{" "}
                <span className="font-medium text-[#f0f3f4]">Gemini</span>.
              </p>
            </div>

            {error && (
              <p className="mt-3 rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-100">
                {error}
              </p>
            )}
          </form>

          <section className="flex flex-col rounded-2xl border border-[#1b242f] bg-[#111820] p-4 shadow-xl shadow-black/70 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-[#f0f3f4] sm:text-base">
                Model scores
              </h2>
              <span className="rounded-full bg-[#05080c] px-2.5 py-1 text-[11px] font-medium text-[#c3c8ce]">
                {results ? `${results.length} models` : "Awaiting run"}
              </span>
            </div>

            {!results && !isSubmitting && (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#1b242f] bg-[#05080c] px-4 py-10 text-center">
                <p className="text-sm font-medium text-[#f0f3f4]">
                  No evaluations yet
                </p>
                <p className="max-w-xs text-[11px] text-[#7b848f]">
                  Paste a snippet and run the benchmark to see how each model
                  scores your code.
                </p>
              </div>
            )}

            {isSubmitting && (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-[#1b242f] bg-[#05080c] px-4 py-10 text-center">
                <div className="flex items-center gap-2 text-[#f0f3f4]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
                  <span className="text-sm font-medium">
                    Querying models…
                  </span>
                </div>
                <p className="max-w-xs text-[11px] text-[#7b848f]">
                  This may take a couple of seconds depending on provider
                  latency.
                </p>
              </div>
            )}

            {results && !isSubmitting && (
              <div className="flex flex-1 flex-col gap-3">
                <ul className="space-y-3">
                  {results.map((result) => {
                    const hasError = !!result.error;
                    const scoreDisplay =
                      typeof result.score === "number"
                        ? result.score.toFixed(2)
                        : "—";

                    return (
                      <li
                        key={`${result.provider}-${result.model}`}
                        className="rounded-xl border border-[#1b242f] bg-[#05080c] px-4 py-4 text-xs sm:text-[13px]"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-[#111820] px-2 py-0.5 text-[11px] uppercase tracking-wide text-[#c3c8ce]">
                              {result.provider}
                            </span>
                            <span className="truncate text-[11px] text-[#7b848f] sm:text-xs">
                              {result.model}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-xl font-semibold text-[#f0f3f4]">
                              {scoreDisplay}
                            </span>
                            <span className="text-[10px] text-[#7b848f]">
                              / 10
                            </span>
                          </div>
                        </div>
                        {hasError ? (
                          <p className="mt-1 break-words text-[11px] leading-relaxed text-red-300 sm:text-xs">
                            {result.error ?? "Error from model"}
                          </p>
                        ) : result.reason ? (
                          <p className="mt-1 break-words text-[11px] leading-relaxed text-[#c3c8ce] sm:text-xs">
                            {result.reason}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-2 border-t border-[#1b242f] pt-2 text-[10px] text-[#7b848f]">
                  Scores are independent judgments from each model, using the
                  same strict system prompt and scale.
                </div>
              </div>
            )}
          </section>
        </section>
      </main>
    </div>
  );
}
