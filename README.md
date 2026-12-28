### QueryPilot
Compare PostgreSQL indexes and AI-generated SQL rewrites on the same sample data. See which option runs fastest, inspect its execution plan and check whether it returns the same results.

QueryPilot runs locally. You can benchmark indexes without a model or select a local Ollama model for SQL review. No paid API key is required.

Setup · Run the app · First benchmark · Workflow · Troubleshooting
## First benchmark
Once the app is running, select Customer orders, 50,000 rows and Benchmark only. Click Optimize query to run this example.
SELECT id, total, created_at
FROM orders
WHERE customer_id = 42
  AND status = 'paid'
ORDER BY id DESC
LIMIT 20;
1. Open Original → Execution plan. Check whether PostgreSQL scans the table and sorts the matching rows.
2. Compare the index on customer_id with the composite index on (customer_id, status, id). Check the median execution time, index build time and storage.
3. Select a local model such as qwen3:4b if installed, then run the same query again. Review the explanation and any proposed rewrite.
4. Repeat with 100,000 rows. History keeps the last 15 runs in your browser.
## Setup on macOS
Use Python 3.12, Node.js 22 with npm and PostgreSQL 16. Install missing tools with Homebrew.
brew install python@3.12 node@22 postgresql@16
If Homebrew's versioned tools are missing from your PATH, run this in each terminal where you need them.
export PATH="$(brew --prefix node@22)/bin:$(brew --prefix postgresql@16)/bin:$(brew --prefix python@3.12)/bin:$PATH"
## PostgreSQL
If you already have PostgreSQL running on port 5432, use that instance. Otherwise start the Homebrew service.
brew services start postgresql@16
pg_isready -h 127.0.0.1 -p 5432
Once PostgreSQL accepts connections, create the demo role and database as a local PostgreSQL administrator. Skip any that already exist.
createuser qp_demo
createdb querypilot
Verify the same connection that FastAPI uses.
psql -h 127.0.0.1 -U qp_demo -d querypilot -c "SELECT current_user, current_database();"
The result should show qp_demo and querypilot. The role needs CONNECT and TEMPORARY privileges. QueryPilot creates a temporary orders table for each request and discards it afterward. No manual table setup or data import is needed.
## Ollama (optional)
Open the Ollama app or run ollama serve in a separate terminal if the service is stopped. Run ollama list to see installed model names. Use the refresh button next to the model selector in QueryPilot. For AI review, choose a local model that supports structured JSON output.
## Run the app
Open two terminals in the project root, the folder containing backend and frontend.
Terminal 1 — FastAPI
cd backend
python3.12 -m venv .ravi
./.ravi/bin/python -m pip install -r requirements.txt
./.ravi/bin/python -m uvicorn main:app --reload
If you already have the .ravi environment, skip its creation. On subsequent starts, run just the last command from backend. Using the explicit Python path keeps Uvicorn and the installed packages in the same environment.

Open FastAPI documentation to test the API.
Terminal 2 — React and Tailwind CSS
cd frontend
npm ci
npm run dev
Open QueryPilot or the address printed by Vite. Vite forwards /api requests to FastAPI on port 8000. On later starts, run npm run dev from frontend. Stop each server separately with Ctrl+C.
Configuration
Environment variable	Default
DATABASE_URL	postgresql://qp_demo@127.0.0.1:5432/querypilot
OLLAMA_URL	http://127.0.0.1:11434
To override a default, export the variable in the backend terminal before starting Uvicorn. For password-based PostgreSQL authentication, use a local PostgreSQL password file. Keep credentials out of Git.
## How it works
```mermaid
flowchart TD
    A[Validate SELECT] --> B[Measure original and index options]
    B --> C{Local model selected?}
    C -->|No| F[Rank matching trials]
    C -->|Yes| D[Request structured SQL review]
    D --> E[Validate and test any rewrite]
    E -->|Invalid, mismatched or slower on first try| D
    E -->|Finished or retry used| F
    F --> G[Show timings and plans]
```
## File	Responsibility
[main.py](backend/main.py)	FastAPI model discovery and optimization endpoints
[models.py](backend/models.py)	Pydantic request and response models plus SQLGlot validation
[workflow.py](backend/workflow.py)	LangChain index tool, ChatOllama review and LangGraph routing with at most one retry
[database.py](backend/database.py)	Synthetic orders, isolated index trials, timing and result comparison
[App.jsx](frontend/src/App.jsx)	API calls, app state and browser history
React components	SQL editor, model picker, results and history
Reading the results
- Each candidate runs against the same generated dataset. A transaction savepoint removes each trial index before the next test.
- QueryPilot reports the median PostgreSQL execution time from three warm EXPLAIN ANALYZE runs. This excludes planning, network latency, model inference and index construction.
- Results must match column names, types and rows, including duplicate counts. Ordered queries also compare row order. Include a unique tie-breaker when using LIMIT.
- The fastest matching trial wins. Small timing differences can be noise. Matching one sample does not prove equivalence on every possible dataset.
API
GET /api/models lists available local model tags. POST /api/optimize accepts a query, a sample size of 10,000, 50,000 or 100,000 rows, and an optional model tag.
curl -X POST http://127.0.0.1:8000/api/optimize \
  -H 'Content-Type: application/json' \
  -d '{"sql":"SELECT id FROM orders WHERE customer_id = 42 ORDER BY id","size":50000,"model":""}'
An empty model selects benchmark-only mode. The response includes trials, the zero-based winner index, percentage time saved in gain, returned row count, workflow steps and review notes.
Tests
From backend, run the following with PostgreSQL available. Supplying DATABASE_URL enables the integration tests.
DATABASE_URL=postgresql://qp_demo@127.0.0.1:5432/querypilot ./.ravi/bin/python -m unittest -v
The tests cover invalid SQL, index benchmarking and rejection of an incorrect rewrite followed by a retry. The retry test simulates model responses. To check the frontend production build, run npm run build in frontend.
Troubleshooting
Symptom	What to check
ModuleNotFoundError: No module named 'psycopg'	From backend, run ./.ravi/bin/python -m pip install -r requirements.txt and launch Uvicorn with the same interpreter. A global Anaconda installation can otherwise take precedence.
Check PostgreSQL and DATABASE_URL	Repeat the PostgreSQL connection test above. Check the service, port, role, password and database name. If the connection succeeds, try 10,000 rows. SQL statements have a five-second timeout.
No models appear	Check ollama list, confirm the service is running and refresh the selector. Benchmark-only mode works without Ollama.
Frontend cannot reach FastAPI	Open the API docs on port 8000. Check the backend terminal and the proxy target in [vite.config.js](frontend/vite.config.js).
Query rejected	Start with a built-in example. Use one SELECT on orders with unquoted column names. Joins, subqueries, writes and arbitrary functions are outside the supported subset.
Scope
QueryPilot is a local learning and benchmarking project. It uses synthetic data and has no authentication. Keep it on localhost with a dedicated demo database. It does not apply recommendations to production databases. Browser history stores SQL locally, so avoid pasting sensitive queries.
