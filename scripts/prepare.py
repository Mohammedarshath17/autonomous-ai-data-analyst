"""Reproduce the public, invoice-level demo without persisting customer IDs."""

import argparse
import csv
import hashlib
from collections import Counter, defaultdict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

from openpyxl import load_workbook

URL = "https://archive.ics.uci.edu/static/public/352/online+retail.zip"
CHECKSUM = "43465a06f2ccf7c8b5bd2892bc7defb52f97487934fe93b16ae4c3936424676d"
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "orders.csv"


def prepare(archive: bytes, target: Path):
    with ZipFile(BytesIO(archive)) as bundle:
        source = bundle.read("Online Retail.xlsx")
    if hashlib.sha256(source).hexdigest() != CHECKSUM:
        raise ValueError("Unexpected workbook. Verify the UCI source and schema.")
    workbook = load_workbook(BytesIO(source), read_only=True, data_only=True)
    orders = defaultdict(lambda: [0, Decimal(0)])
    counts = Counter()
    try:
        rows = workbook.active.values
        header = next(rows)
        if header[:8] != (
            "InvoiceNo",
            "StockCode",
            "Description",
            "Quantity",
            "InvoiceDate",
            "UnitPrice",
            "CustomerID",
            "Country",
        ):
            raise ValueError(f"Unexpected schema {header}")
        for invoice, _, _, quantity, when, price, _, country in rows:
            counts["lines"] += 1
            if not date(2010, 12, 1) <= when.date() < date(2011, 12, 1):
                counts["partial_month"] += 1
            elif str(invoice).upper().startswith("C") or quantity <= 0 or price <= 0:
                counts["excluded"] += 1
            else:
                counts["retained"] += 1
                order = orders[when.date(), country, str(invoice)]
                order[0] += quantity
                order[1] += Decimal(str(price)) * quantity
    finally:
        workbook.close()
    if counts["lines"] != 541909 or len({key[2] for key in orders}) != len(orders):
        raise ValueError("Unexpected source row count or inconsistent invoice metadata")
    with target.open("w", newline="", encoding="utf-8") as stream:
        output = csv.writer(stream, lineterminator="\n")
        output.writerow(["order_date", "country", "units", "gross_pence"])
        for (day, country, _), (units, gross) in sorted(orders.items()):
            pence = (gross * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)
            output.writerow([day, country, units, pence])
    print(dict(counts), len(orders), "orders")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--archive", type=Path, help="Use a previously downloaded UCI zip"
    )
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    if args.archive:
        data = args.archive.read_bytes()
    else:
        with urlopen(URL, timeout=90) as response:
            data = response.read()
    prepare(data, args.output)
