from typing import Literal
from pydantic import BaseModel, Field, field_validator
from sqlglot import parse, exp

COLUMNS = ["id", "customer_id", "status", "total", "created_at"]
ALLOWED = set(
    """select from table identifier column star where literal eq neq gt gte lt lte and or paren between in order ordered limit count sum avg min max group alias""".split()
)


def validate_sql(sql: str) -> str:
    try:
        statements = parse(sql, read="postgres")
        if len(statements) != 1 or not isinstance(statements[0], exp.Select):
            raise ValueError()
        tree = statements[0]
        tables = list(tree.find_all(exp.Table))
        if len(tables) != 1 or tables[0].sql() != "orders":
            raise ValueError()
        for node in tree.walk():
            if (
                node.key not in ALLOWED
                or node.comments
                or node.meta.get("name", "").lower()
                not in ("", "sum", "count", "avg", "max", "min")
            ):
                raise ValueError()
            if isinstance(node, exp.Column) and (
                node.name not in COLUMNS or node.table
            ):
                raise ValueError()
            if isinstance(node, exp.Identifier) and node.args.get("quoted"):
                raise ValueError()
            if isinstance(node, exp.Select) and node is not tree:
                raise ValueError()
        # Emit normalized SQL. Never execute the original input.
        return tree.sql(dialect="postgres")
    except Exception as error:
        raise ValueError(
            "Use one simple SELECT on orders. Check the schema and examples."
        ) from error


class Request(BaseModel):
    sql: str = Field(min_length=1, max_length=1800)
    size: Literal[10000, 50000, 100000] = 50000
    model: str = Field(default="", max_length=150, pattern=r"^[a-zA-Z0-9_.:/-]*$")
    clean = field_validator("sql")(validate_sql)


class Advice(BaseModel):
    sql: str = Field(description="Equivalent simple PostgreSQL SELECT on orders")
    reason: str


class Trial(BaseModel):
    name: str
    sql: str
    ms: float
    plan: list[str]
    matches: bool
    index: str = ""
    build_ms: float = 0
    storage_kb: int = 0


class Report(BaseModel):
    trials: list[Trial]
    winner: int
    gain: float
    rows: int
    steps: list[str]
    notes: list[str]
