import React from "react";
import { Play, Terminal, LoaderCircle, Table2 } from "lucide-react";

export const examples = {
  "Customer orders":
    "SELECT id, total, created_at\nFROM orders\nWHERE customer_id = 42\n  AND status = 'paid'\nORDER BY id DESC\nLIMIT 20;",
  "High-value orders":
    "SELECT id, total\nFROM orders\nWHERE total > 4900\nORDER BY total DESC, id DESC\nLIMIT 30;",
  "Daily revenue":
    "SELECT created_at, SUM(total) AS revenue\nFROM orders\nWHERE created_at >= '2025-12-20'\nGROUP BY created_at\nORDER BY created_at;",
  "Order count": "SELECT status, COUNT(*)\nFROM orders\nGROUP BY status;",
};

export default function Editor({ input, update, run, busy }) {
  return (
    <div className="min-w-0 space-y-5">
      <section className="panel">
        <div className="row justify-between p-4 flex-wrap">
          <h2 className="row">
            <Terminal size={18} /> SQL editor
          </h2>
          <select
            aria-label="Load example"
            value={
              Object.keys(examples).find((k) => examples[k] === input.sql) || ""
            }
            onChange={(e) => update({ sql: examples[e.target.value] })}
          >
            <option value="" disabled>
              Load example
            </option>
            {Object.keys(examples).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <div className="bg-[#171c30] text-indigo-50">
          <div className="row px-5 py-3 border-b border-white/10 text-xs text-slate-300">
            <span className="text-violet-300 font-mono">SQL</span> query.sql
          </div>
          <div className="flex pt-4 px-4 font-mono leading-7">
            <div
              aria-hidden
              className="text-slate-500 text-right pr-4 select-none"
            >
              {input.sql
                .split("\n")
                .slice(0, 7)
                .map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
            </div>
            <textarea
              aria-label="SQL query"
              className="bg-transparent w-full h-[212px] resize-none outline-none caret-violet-300"
              spellCheck={false}
              wrap="off"
              value={input.sql}
              maxLength={1800}
              onChange={(e) => update({ sql: e.target.value })}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  run();
                }
              }}
            />
          </div>
        </div>
        <div className="row flex-wrap justify-between p-4">
          <select
            aria-label="Sample size"
            value={input.size}
            onChange={(e) => update({ size: Number(e.target.value) })}
          >
            {[10000, 50000, 100000].map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString("en-US")} rows
              </option>
            ))}
          </select>
          <button
            onClick={run}
            disabled={busy || !input.sql.trim()}
            className="row rounded-lg bg-indigo-600 font-semibold text-white px-5 py-3"
          >
            {busy ? (
              <LoaderCircle className="animate-spin" size={16} />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
            {busy ? "Running…" : "Optimize query"}
          </button>
        </div>
      </section>
      <section className="panel p-5">
        <h2 className="row">
          <Table2 size={17} />
          orders <span className="ml-auto label">Sample table</span>
        </h2>
        <div className="mt-3 divide-y">
          {["id", "customer_id", "status", "total", "created_at"].map(
            (name, i) => (
              <div
                key={name}
                className="row py-2 justify-between font-mono text-xs"
              >
                {name}
                <span className="text-slate-500">
                  {["integer", "integer", "text", "integer", "date"][i]}
                </span>
              </div>
            ),
          )}
        </div>
        <p className="text-xs text-slate-500 mt-3">
          Use one SELECT with filters, sorting or aggregates. Each run creates a
          fresh temporary table.
        </p>
      </section>
    </div>
  );
}
