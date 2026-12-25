# Invoice snapshot

Source: Chen, D. (2015). [Online Retail](https://doi.org/10.24432/C5BW33) [Dataset]. UCI Machine Learning Repository. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The derived CSV is shared under the same license. This project is an independent analysis.

Run `uv run python scripts/prepare.py` to download the original workbook, verify its SHA-256 digest and regenerate `data/orders.csv`. To reuse a local download, add `--archive /path/to/online+retail.zip`. Use `--output` for an alternative target.

| Processing stage | Count |
|---|---:|
| Source line items | 541,909 |
| Removed incomplete December 2011 | 25,525 |
| Removed credits, nonpositive prices or quantities from the remaining data | 11,391 |
| Retained positive lines | 504,993 |
| Invoices after aggregation | 19,141 |

Each row represents one invoice. The four columns are invoice date, country label, total units and gross value in integer pence. Invoice and customer identifiers are omitted. Country names follow the workbook, including “EIRE” and “Unspecified”. Repeated source lines are retained. Each invoice is rounded to the nearest penny, half up, after summing its lines.

Gross sales include positive charges such as postage. Units include quantities for such charges. Results measure gross billed activity before returns. The data cannot establish profit or net revenue. The sample covers one UK retailer and twelve complete calendar months. Saturday has no eligible transactions. A missing month or weekday has zero sales, units and orders, with an undefined average order value.

The reconciled total is 1,002,789,186 pence across 5,274,128 units and 38 distinct market labels. The CSV SHA-256 is `5769832df2f40caf9db3e45dbd78c4f099c3e2dca86895d20c8976204625759d`.
