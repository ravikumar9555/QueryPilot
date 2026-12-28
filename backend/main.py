import httpx, psycopg
from fastapi import FastAPI, HTTPException
from workflow import optimize, OLLAMA
from models import Request, Report

app = FastAPI(title="QueryPilot")


@app.get("/api/models")
def models():
    try:
        response = httpx.get(OLLAMA + "/api/tags", timeout=3)
        response.raise_for_status()
        return [
            m["name"]
            for m in response.json()["models"]
            if "cloud" not in m["name"].lower()
        ]
    except (httpx.HTTPError, ValueError, KeyError):
        return []


@app.post("/api/optimize", response_model=Report)
def run(request: Request):
    if request.model and request.model not in models():
        raise HTTPException(
            422, "Model unavailable. Refresh models or choose benchmark only."
        )
    try:
        return optimize(request)
    except (KeyError, psycopg.OperationalError):
        raise HTTPException(
            503, "Check PostgreSQL and DATABASE_URL. The query may also have timed out."
        )
    except psycopg.Error as error:
        raise HTTPException(422, error.diag.message_primary or "Check the query.")
