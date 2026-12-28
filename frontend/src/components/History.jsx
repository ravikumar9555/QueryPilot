import React from "react";
export default function History({ items, open, clear }) {
  return (
    <section className="panel p-6">
      <div className="row justify-between mb-5">
        <h2>Recent runs on this browser</h2>
        <button className="text-indigo-600" onClick={clear}>
          Clear history
        </button>
      </div>
      {!items.length && <p>No saved results yet.</p>}
      {items.map(({ input, report, date }, i) => (
        <button
          key={i}
          onClick={() => open(items[i])}
          className="block w-full text-left py-4 border-t"
        >
          <div className="row justify-between text-xs text-slate-500">
            <span>
              {date} · {input.size} rows · {input.model || "Benchmark only"}
            </span>
            <b className="text-indigo-600">{report.gain}% saved</b>
          </div>
          <p className="truncate font-mono mt-3">{input.sql}</p>
        </button>
      ))}
    </section>
  );
}
