from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from engine import solve

TARGET = 8  # frozen per requirement

app = FastAPI(title="Make Eight")

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


class SolveRequest(BaseModel):
    input: str


@app.post("/api/solve")
def api_solve(req: SolveRequest):
    try:
        expressions = solve(req.input, TARGET)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {
        "input": req.input,
        "target": TARGET,
        "count": len(expressions),
        "expressions": expressions,
    }


# serve the static frontend last so /api/* routes above take priority
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
