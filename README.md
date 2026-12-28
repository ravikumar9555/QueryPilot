# QueryPilot

A local SQL performance lab for React, Tailwind CSS, FastAPI, Pydantic, LangChain, LangGraph, PostgreSQL and Ollama. No paid API key is needed.

## One-time setup on macOS

Extract into a new folder. Use Homebrew to install any missing dependencies. If you already have a local PostgreSQL server running on port 5432, use it instead of starting another.

```bash
brew install python@3.12 node postgresql@16
brew services start postgresql@16
export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
createuser qp_demo
createdb querypilot
```

The default connection is postgresql://qp_demo@127.0.0.1:5432/querypilot. The role only needs CONNECT and TEMPORARY privileges, available by default on a new database. If your server requires a password, set one with the psql command `\password qp_demo` as an administrator and use a local .pgpass file. For a different connection, export DATABASE_URL in the backend terminal before starting FastAPI. Use a dedicated demo database. Each run creates and discards a temporary orders table.

Open the Ollama app and run `ollama list` to check your local Qwen tag. The model selector prefers Qwen 3B. Choose Benchmark only to run without AI.

## Terminal 1 — FastAPI

Start in the extracted QueryPilot folder.

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

For later runs, activate the existing environment and run the last command. Open http://127.0.0.1:8000/docs for the API.

## Terminal 2 — React

Start in the same QueryPilot folder.

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 or the address Vite prints. Vite forwards /api to FastAPI. Skip npm ci on later runs unless dependencies change. Stop each development server separately with Ctrl+C. PostgreSQL runs independently. To stop the Homebrew service when no other apps need it, use `brew services stop postgresql@16`.

## Try the demo

1. Keep Customer orders and 50,000 rows. Click **Optimize query**.
2. Select Original and expand Execution plan. Look for a sequential scan.
3. Click the composite index row. Compare its plan, median time, build time and storage. Copy SQL copies the candidate for inspection only.
4. Read the workflow and local model review. Increase the dataset to 100,000 and run again. Compare the runs in History.
5. Try Order count to see a query with no filter or sort index candidates.

## How the code works

- frontend/src/App.jsx holds the current query, API calls and the last 15 runs in browser storage. Clear history removes saved runs.
- frontend/src/components contains Editor, ModelPicker, Results and History. Each component is a separate readable JSX file.
- backend/main.py lists models with GET /api/models and accepts POST /api/optimize.
- backend/models.py uses Pydantic and SQLGlot to limit inputs to a subset of SELECT statements on orders. Use unquoted column names, simple comparisons, aggregates, sorting and limits. No joins, subqueries, DDL or arbitrary functions.
- backend/database.py builds fresh synthetic orders, runs each trial in a savepoint and rolls it back. It compares output names, types and rows including duplicates. For ordered queries it checks row order. Use a unique tie breaker with LIMIT.
- backend/workflow.py uses a LangChain tool to propose indexes from filters and sorting. LangGraph routes from benchmark to optional Ollama review and ranking. ChatOllama returns a structured Pydantic answer. A rejected or slower rewrite gets one more attempt. Validated rewrites compete independently with the original and index options. The fastest matching sample wins. AI text is advisory.
- backend/test_app.py tests input validation, PostgreSQL indexing and an incorrect model rewrite followed by a retry.

## Tests

In the backend folder with the virtual environment active, run

```bash
DATABASE_URL=postgresql://qp_demo@127.0.0.1:5432/querypilot python -m unittest -v
```

The retry test uses simulated model replies.

The backend defaults to http://127.0.0.1:11434 for Ollama. Set OLLAMA_URL before startup for another local address. The model must support structured JSON. If review fails, check the model tag and available memory. The index benchmark can still run.

## Scope

This is a local portfolio demo. Use only the disposable demo database and local models. Keep the app on localhost. It has no authentication or production isolation. It does not inspect live production workloads, connect to GitHub, analyze Hibernate or deploy changes.

Timings are median PostgreSQL execution times across three warm EXPLAIN ANALYZE runs, excluding planning, network and index construction. Small differences may be noise. A sample match cannot prove equivalence on every database. Review generated SQL and test additional datasets before relying on it.
