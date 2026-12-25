"""Local nearest-example retrieval maps short questions onto a closed query schema."""

import re
from dataclasses import dataclass
from typing import Literal

from sklearn.feature_extraction.text import TfidfVectorizer


class Unsupported(ValueError):
    """The question cannot be answered using the data and operations available."""


Metric = Literal["sales", "orders", "units", "aov", "profit"]
Dimension = Literal["month", "state", "weekday"]


@dataclass(frozen=True)
class Plan:
    metric: Metric
    dimension: Dimension
    state: str | None = None
    limit: int | None = None


METRICS = {
    "sales": [
        "sales",
        "revenue",
        "gross sales",
        "turnover",
        "money earned",
        "income",
        "money made",
    ],
    "orders": [
        "number of orders",
        "orders",
        "order count",
        "invoices",
        "transactions",
        "purchases",
    ],
    "units": [
        "units",
        "quantity",
        "items sold",
        "volume sold",
        "products sold",
        "pieces sold",
        "unit sales",
        "items",
    ],
    "profit": ["profit", "profits", "profitability"],
    "aov": [
        "average order value",
        "avg order value",
        "average basket value",
        "aov",
        "average order size in rupees",
        "average order amount",
        "revenue per order",
        "sales per order",
        "average spend per order",
    ],
}
DIMENSIONS = {
    "month": ["monthly", "month", "months", "over time", "trend", "month by month"],
    "state": ["states", "state", "market", "markets", "where"],
    "weekday": [
        "weekday",
        "weekdays",
        "day of the week",
        "day of week",
        "days of the week",
    ],
}


class TopicIndex:
    def __init__(self, examples: dict[str, list[str]]):
        samples = [
            (topic, phrase) for topic, phrases in examples.items() for phrase in phrases
        ]
        self.labels, self.phrases = zip(*samples)
        self.encoder = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
        self.matrix = self.encoder.fit_transform(self.phrases)

    def closest(self, text: str) -> str:
        scores = (self.matrix @ self.encoder.transform([text]).T).toarray().ravel()
        if scores.max() < 0.32:
            raise Unsupported("Try sales, orders, units sold or average order value.")
        return self.labels[scores.argmax()]


metric_index = TopicIndex(METRICS)

HELP = "Ask for one metric by month, state or weekday. Use the date menu to set the period."
# Reject unrecognised qualifiers instead of silently dropping filters.
FILLER_WORDS = """
a across all an are as at best between biggest break breakdown bring brought by
can chart coming compare compared did distributed distribution do does doing down
each earn earned for from generate generated get give graph had has have highest
how i in is largest leading like list look made make many me more most much of on
our out per perform performed please plot rank ranked see sell show sold sort
split tell the their there throughout to top total totals trend trends was we
were what when where which with would you your
"""
FILLER = set(FILLER_WORDS.split())
KNOWN = FILLER | set(
    " ".join(
        metric_index.phrases + tuple(p for ps in DIMENSIONS.values() for p in ps)
    ).split()
)


def plan_question(question: str, states: tuple[str, ...]) -> Plan:
    question = re.sub(r"\b(?:in )?india\b", "", question, flags=re.IGNORECASE)
    text = " ".join(re.findall(r"[a-z0-9]+", question.lower()))
    text = re.sub(r"\b(show|give|tell) us\b", r"\1", text)
    aliases = {c.lower(): c for c in states}
    aliases.update(
        {
            "mp": "Madhya Pradesh",
            "tn": "Tamil Nadu",
            "mh": "Maharashtra",
            "wb": "West Bengal",
        }
    )
    state = None
    for name, canonical in aliases.items():
        if re.search(rf"\b{re.escape(name)}\b", text):
            if state:
                raise Unsupported("Ask about one state or compare sales by state.")
            state = canonical
            text = re.sub(rf"\b{re.escape(name)}\b", " ", text)
    limit = None
    if match := re.search(r"\btop (\d+)\b", text):
        limit = int(match[1])
        if not 1 <= limit <= len(states):
            raise Unsupported(f"Choose a top count between 1 and {len(states)}.")
        text = text.replace(match[0], " ")
    tokens = set(text.split())
    if tokens - KNOWN:
        raise Unsupported(HELP)
    if "per" in tokens and not re.search(
        r"\b(revenue|sales|average spend) per order\b", text
    ):
        raise Unsupported(
            "The only supported ratio is average order value (sales per order)."
        )
    if tokens & {"average", "avg"} and not tokens & {"order", "basket"}:
        raise Unsupported(HELP)
    if not tokens & {
        "sales",
        "profit",
        "profits",
        "profitability",
        "revenue",
        "turnover",
        "money",
        "income",
        "order",
        "orders",
        "purchases",
        "transactions",
        "invoices",
        "aov",
        "basket",
        "units",
        "items",
        "quantity",
        "products",
        "pieces",
        "volume",
    }:
        raise Unsupported(HELP)
    dimensions = [
        name
        for name, phrases in DIMENSIONS.items()
        if any(re.search(rf"\b{p}\b", text) for p in phrases)
    ]
    if len(dimensions) > 1:
        raise Unsupported(HELP)
    dimension = dimensions[0] if dimensions else "month"
    if (state and dimension == "state") or (limit and dimension != "state"):
        raise Unsupported("Use a top count for states, or name one state for a trend.")
    metric = metric_index.closest(text)
    if metric == "aov" and not tokens & {"aov", "average", "avg", "per"}:
        raise Unsupported(HELP)
    return Plan(metric, dimension, state, limit)
