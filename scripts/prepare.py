"""Build the de-identified Indian FY 2018–19 sample from Kaggle's CC0 snapshot."""

import argparse
import csv
import hashlib
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

URL = "https://www.kaggle.com/api/v1/datasets/download/benroshan/ecommerce-data"
DIGESTS = {
    "List of Orders.csv": "abe7bf6c8aa7e81f6ac81df4b5cc2f754899a1274bf5193f91c9f36d1812ef4d",
    "Order Details.csv": "855d5b1f0c38da749f99b4d2f84b7ec0a84418b6f95f79e6c930244e15f4dd5d",
    "Sales target.csv": "47a822725737aa037516a45a7ef7da46674f068ec69f09b373b930e4f39244ea",
}
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "orders.csv"


def records(z: ZipFile, name: str):
    raw = z.read(name)
    if hashlib.sha256(raw).hexdigest() != DIGESTS[name]:
        raise ValueError(f"Source changed. Review {name} before updating its checksum.")
    return csv.DictReader(raw.decode("utf-8-sig").splitlines())


def paise(value: str) -> int:
    exact = Decimal(value) * 100
    if exact != int(exact):
        raise ValueError("Fraction of a paisa")
    return int(exact)


def prepare(archive: bytes, target: Path):
    orders = {}
    sales = defaultdict(lambda: [0, 0, 0])
    categories = defaultdict(lambda: [0, 0])
    with ZipFile(BytesIO(archive)) as z:
        for r in records(z, "List of Orders.csv"):
            if not any(r.values()):
                continue
            key = r["Order ID"]
            when = datetime.strptime(r["Order Date"], "%d-%m-%Y").date()
            state = r["State"].strip()
            if (
                not date(2018, 4, 1) <= when < date(2019, 4, 1)
                or not state
                or not key
                or key in orders
            ):
                raise ValueError("Invalid order header")
            orders[key] = (when, state)
        for r in records(z, "Order Details.csv"):
            key = r["Order ID"]
            when, _ = orders[key]
            qty, amount, profit = (
                int(r["Quantity"]),
                paise(r["Amount"]),
                paise(r["Profit"]),
            )
            if qty <= 0 or amount <= 0:
                raise ValueError("Unexpected nonpositive order line")
            sales[key][0] += qty
            sales[key][1] += amount
            sales[key][2] += profit
            record = categories[when.strftime("%Y-%m"), r["Category"]]
            record[0] += amount
            record[1] += profit
        targets = {}
        for r in records(z, "Sales target.csv"):
            month = datetime.strptime(r["Month of Order Date"], "%b-%y").strftime(
                "%Y-%m"
            )
            targets[month, r["Category"]] = paise(r["Target"])
    if (
        orders.keys() != sales.keys()
        or len(orders) != 500
        or categories.keys() != targets.keys()
        or len(targets) != 36
    ):
        raise ValueError("Could not reconcile order and category keys")
    with target.open("w", newline="", encoding="utf-8") as out:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(["order_date", "state", "units", "gross_paise", "profit_paise"])
        for key in sorted(orders, key=lambda k: (orders[k], k)):
            writer.writerow([*orders[key], *sales[key]])
    with target.with_name("targets.csv").open("w", newline="", encoding="utf-8") as out:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(
            ["month", "category", "sales_paise", "profit_paise", "target_paise"]
        )
        for k in sorted(targets):
            writer.writerow([*k, *categories[k], targets[k]])
    print(f"{len(orders)} orders and {len(targets)} monthly category targets")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    if args.archive:
        data = args.archive.read_bytes()
    else:
        with urlopen(URL, timeout=90) as response:
            data = response.read()
    prepare(data, args.output)
