import React, { useState } from "react";
import { ChartNoAxesColumn, CheckCircle2, Copy, Workflow } from "lucide-react";
export default function Results({ report, busy }) {
  const [selected, setSelected] = useState(null);
  const [copied, setCopied] = useState("");
  if (!report)
    return (
      <section className="panel p-12 text-center self-start">
        <ChartNoAxesColumn size={46} className="mx-auto text-indigo-500 mb-5" />
        <h2>{busy ? "Testing your query…" : "Compare query performance"}</h2>
        <p className="text-slate-500 mt-2">
          {busy
            ? "PostgreSQL benchmarks each option. Local model review can take a few minutes."
            : "Run the example to compare timings, check results and inspect the execution plan."}
        </p>
      </section>
    );
  const { trials, winner, gain, rows, steps, notes } = report;
  const best = trials[winner];
  const current = trials[selected ?? winner];
  const max = Math.max(...trials.map((t) => t.ms), 0.001);
  const code =
    (current.index ? current.index + ";\n\n" : "") + current.sql + ";";
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied("Copied");
    } catch {
      setCopied("Select SQL to copy");
    }
  }
  return (
    <div className="space-y-5 min-w-0">
      <section className="panel p-5">
        <h2 className="row">
          <ChartNoAxesColumn size={19} />
          Benchmark results
          <span className="label ml-auto">{rows} rows returned</span>
        </h2>
        <div className="my-5 p-5 rounded-xl bg-indigo-50 text-indigo-950 flex justify-between items-center flex-wrap gap-2">
          <div>
            <p className="text-3xl font-semibold tracking-tight">
              {best.ms} <span className="text-lg">ms</span>
            </p>
            <p className="mt-1">{best.name} · fastest match</p>
          </div>
          <span className="text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full text-xs font-semibold">
            {gain ? gain + "% less time" : "Keep original"}
          </span>
        </div>
        {trials.map((t, i) => (
          <button
            key={i}
            onClick={() => {
              setSelected(i);
              setCopied("");
            }}
            className={
              "block text-left w-full rounded-lg p-3 border " +
              (current === t
                ? "border-indigo-200 bg-indigo-50/40"
                : "border-transparent")
            }
          >
            <div className="row justify-between mb-2 font-medium">
              {t.name}
              {!t.matches && <span className="text-red-600">Mismatch</span>}
              <span className="font-mono text-xs">{t.ms} ms</span>
            </div>
            <div className="bg-slate-100 rounded-full">
              <div
                style={{ width: Math.max(1, (t.ms / max) * 100) + "%" }}
                className={
                  "h-2 rounded-full " +
                  (i === winner ? "bg-indigo-500" : "bg-slate-400")
                }
              />
            </div>
          </button>
        ))}
        <p className="text-slate-500 text-xs mt-4">
          Median of 3 runs, excluding index build time. Select a row to inspect
          it.
        </p>
      </section>
      <section className="panel p-5">
        <div className="row justify-between">
          <h2>{current.name}</h2>
          <button className="row text-indigo-600" onClick={copy}>
            <Copy size={14} />
            {copied || "Copy SQL"}
          </button>
        </div>
        <pre className="bg-slate-100 p-4 rounded-lg my-3">{code}</pre>
        {current.index && (
          <p className="text-xs mb-3">
            Build time {current.build_ms} ms · Storage {current.storage_kb} KB
          </p>
        )}
        <p className={current.matches ? "text-emerald-700" : "text-red-700"}>
          {current.matches
            ? "Matches original on this sample"
            : "Rejected · different sample results"}
        </p>
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold">
            Execution plan
          </summary>
          <pre className="mt-3">{current.plan.join("\n")}</pre>
        </details>
      </section>
      <section className="panel p-5 space-y-3">
        <h2 className="row">
          <Workflow size={18} />
          LangGraph workflow
        </h2>
        {steps.map((step) => (
          <div key={step} className="row text-slate-600">
            <CheckCircle2 size={15} className="text-emerald-600" />
            {step}
          </div>
        ))}
        {notes.length > 0 && <h2 className="pt-2">Local model review</h2>}
        {notes.map((note, i) => (
          <p key={i} className="text-slate-600">
            {note}
          </p>
        ))}
      </section>
    </div>
  );
}
