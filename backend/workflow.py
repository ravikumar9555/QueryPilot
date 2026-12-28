import os
from typing import TypedDict
from contextlib import closing
import psycopg
from langchain.tools import tool
from langchain_ollama import ChatOllama
from langgraph.graph import StateGraph, START, END
from sqlglot import parse_one, exp
from database import connect, measure
from models import Request, Report, Advice, validate_sql, Trial, COLUMNS

OLLAMA = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")


@tool
def index_options(sql: str) -> list[str]:
    """Suggest index columns based on equality filters, ranges and sorting."""
    tree = parse_one(sql, read="postgres")
    groups = []
    for tag in ["where", "order"]:
        clause = tree.args.get(tag)
        if clause:
            groups.extend(c.name for c in clause.find_all(exp.Column))
    equal = [
        e.left.name for e in tree.find_all(exp.EQ) if isinstance(e.left, exp.Column)
    ]
    columns = list(dict.fromkeys(c for c in equal + groups if c in COLUMNS))
    if not columns:
        return []
    return [
        "CREATE INDEX qp_idx ON orders (" + ", ".join(columns[:n]) + ")"
        for n in sorted({1, len(columns)})
    ]


class State(TypedDict):
    request: Request
    trials: list[Trial]
    steps: list[str]
    notes: list[str]
    retry: bool
    attempt: int
    report: Report


def optimize(request: Request) -> Report:
    with closing(connect(request.size)) as db:
        original, baseline = measure(db, request.sql, "Original")
        indexes = index_options.invoke({"sql": request.sql})

        def benchmark(state):
            trials = [original]
            for index in indexes:
                label = "Composite index" if "," in index else "Single index"
                candidate, _ = measure(db, request.sql, label, baseline, index)
                trials.append(candidate)
            return {
                "trials": trials,
                "steps": ["Measured original", f"Tested {len(indexes)} indexes"],
                "notes": [],
                "attempt": 0,
            }

        def rewrite(state):
            attempt = state["attempt"] + 1
            steps = state["steps"] + [f"Ollama review {attempt}"]
            notes = state["notes"].copy()
            trials = state["trials"].copy()
            retry = False
            prompt = f"""Optimize this PostgreSQL query. Table orders(id int, customer_id int, status text, total int, created_at date).
            Return only an equivalent SELECT in sql. Preserve output names, types, duplicates, ordering and limits.
            Use simple filters, aggregates, GROUP BY, ORDER BY only. No functions other than aggregates, subqueries, comments, joins or DDL.
            If no rewrite is useful return original. In reason explain the plan and best index in plain English in two sentences.
            Query: {request.sql}
            Measured candidates: {[t.model_dump() for t in trials]}
            Previous feedback: {notes}"""
            try:
                llm = ChatOllama(
                    model=request.model,
                    base_url=OLLAMA,
                    temperature=0,
                    num_predict=450,
                    client_kwargs={"timeout": 90},
                )
                advice = llm.with_structured_output(
                    Advice, method="json_schema"
                ).invoke(prompt)
                sql = validate_sql(advice.sql)
                notes.append(advice.reason)
                if sql != request.sql:
                    trial, _ = measure(db, sql, f"Rewrite {attempt}", baseline)
                    trials.append(trial)
                    if not trial.matches or trial.ms >= original.ms:
                        retry = True
                        notes.append(
                            "Rewrite changed the sample results or did not improve time. Try a different approach."
                        )
                else:
                    notes.append("The model kept the original SQL.")
            except (ValueError, psycopg.Error):
                notes.append(
                    "Invalid rewrite. Use a supported SELECT with the same output."
                )
                retry = True
            except Exception:
                notes.append(
                    "Ollama review failed. Check your model, connection and structured output support. Index results are available."
                )
            return dict(
                steps=steps, notes=notes, trials=trials, retry=retry, attempt=attempt
            )

        def rank(state):
            trials = state["trials"]
            winner = min(
                (i for i, t in enumerate(trials) if t.matches),
                key=lambda i: trials[i].ms,
            )
            gain = (
                round(100 * (original.ms - trials[winner].ms) / original.ms, 1)
                if original.ms
                else 0
            )
            return {
                "report": Report(
                    trials=trials,
                    winner=winner,
                    gain=gain,
                    rows=len(baseline[1]),
                    steps=state["steps"] + ["Checked results", "Ranked by median time"],
                    notes=state["notes"],
                )
            }

        graph = StateGraph(State)
        graph.add_node("benchmark", benchmark)
        graph.add_node("rewrite", rewrite)
        graph.add_node("rank", rank)
        graph.add_edge(START, "benchmark")
        graph.add_conditional_edges(
            "benchmark", lambda s: "rewrite" if request.model else "rank"
        )
        graph.add_conditional_edges(
            "rewrite",
            lambda s: "rewrite" if s["retry"] and s["attempt"] < 2 else "rank",
        )
        graph.add_edge("rank", END)
        return graph.compile().invoke({"request": request})["report"]
