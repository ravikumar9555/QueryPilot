import React from "react";
import { RefreshCw, Cpu } from "lucide-react";
export default function ModelPicker({ models, model, update, refresh }) {
  return (
    <div className="min-w-0">
      <div className="row">
        <Cpu size={17} />
        <select
          className="min-w-0 max-w-56"
          aria-label="Ollama model"
          value={model}
          onChange={(e) => update({ model: e.target.value })}
        >
          <option value="">Benchmark only</option>
          {models.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <button title="Refresh Ollama models" onClick={refresh}>
          <RefreshCw size={16} />
        </button>
      </div>
      <p className="text-xs text-slate-500 mt-2">
        {model
          ? "Ollama · local review"
          : models.length
            ? "Select a model for AI review"
            : "Start Ollama and refresh for AI review"}
      </p>
    </div>
  );
}
