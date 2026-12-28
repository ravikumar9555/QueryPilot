import React, { useEffect, useState } from "react";
import {
  Database,
  History as Clock,
  Layers,
  SquareTerminal,
} from "lucide-react";
import ModelPicker from "./components/ModelPicker";
import Editor, { examples } from "./components/Editor";
import History from "./components/History";
import Results from "./components/Results";

export default function App() {
  const [input, setInput] = useState({
    sql: Object.values(examples)[0],
    size: 50000,
    model: "",
  });
  const [models, setModels] = useState([]);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);
  const [items, setItems] = useState(() =>
    JSON.parse(localStorage.getItem("qp-runs") || "[]"),
  );

  function update(change) {
    setInput((old) => ({ ...old, ...change }));
    setReport(null);
    setError("");
  }
  async function refresh() {
    try {
      const res = await fetch("/api/models");
      if (!res.ok) throw Error();
      const names = await res.json();
      setModels(names);
      update({
        model:
          names.find((n) => /qwen.*3b/i.test(n)) ||
          names.find((n) => /qwen/i.test(n)) ||
          "",
      });
    } catch {
      setError("Cannot reach FastAPI. Check the backend and refresh.");
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  function save(list) {
    setItems(list);
    localStorage.setItem("qp-runs", JSON.stringify(list));
  }
  async function run() {
    if (busy || !input.sql.trim()) return;
    setBusy(true);
    setReport(null);
    setError("");
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok)
        throw Error(data.detail?.[0]?.msg || data.detail || "Check your SQL.");
      setReport(data);
      save(
        [
          { input, report: data, date: new Date().toLocaleString() },
          ...items,
        ].slice(0, 15),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function open(item) {
    setInput(item.input);
    setReport(item.report);
    setHistory(false);
    setError("");
  }

  return (
    <>
      <header className="bg-white border-b">
        <div className="row max-w-6xl px-5 mx-auto gap-6 sm:gap-10 h-16">
          <div className="row text-lg font-bold tracking-tight">
            <span className="bg-indigo-600 rounded-xl p-2 text-white">
              <Layers size={21} />
            </span>
            QueryPilot
          </div>
          {["SQL lab", "History"].map((name, i) => (
            <button
              key={name}
              onClick={() => setHistory(Boolean(i))}
              className={
                "row h-full font-medium border-b-2 " +
                (history === Boolean(i)
                  ? "text-indigo-600 border-indigo-600"
                  : "border-transparent text-slate-500")
              }
            >
              {i ? <Clock size={16} /> : <SquareTerminal size={16} />} {name}
            </button>
          ))}
          <span className="hidden sm:flex row ml-auto text-slate-500 text-xs">
            <Database size={14} />
            PostgreSQL sandbox
          </span>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-5 py-8">
        {history ? (
          <History items={items} open={open} clear={() => save([])} />
        ) : (
          <fieldset disabled={busy} className="min-w-0">
            <div className="row justify-between flex-wrap gap-5 mb-7">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight mb-2">
                  Query lab
                </h1>
                <p className="text-slate-500">
                  Test SQL changes against the same sample data.
                </p>
              </div>
              <ModelPicker
                models={models}
                model={input.model}
                update={update}
                refresh={refresh}
              />
            </div>
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 text-red-800 p-4 mb-4"
              >
                {error}
              </div>
            )}
            <div className="grid lg:grid-cols-2 gap-6">
              <Editor input={input} update={update} run={run} busy={busy} />
              <Results report={report} busy={busy} />
            </div>
          </fieldset>
        )}
      </main>
    </>
  );
}
