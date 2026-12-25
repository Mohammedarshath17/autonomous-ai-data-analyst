# Indian e-commerce sample · FY 2018–19

[Ben Roshan’s E-Commerce Data](https://www.kaggle.com/datasets/benroshan/ecommerce-data) on Kaggle is published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The uploader describes a university exercise. Treat these figures as an educational example. The source does not establish the authenticity of the transactions or document how profit was calculated. Luma interprets the amounts as Indian rupees.

## Rebuild

From the repository root, run the following with Python 3.12 or 3.13.

```sh
python scripts/prepare.py
# If Kaggle requires an interactive download, supply the original ZIP.
python scripts/prepare.py --archive /path/to/archive.zip
```

The script checks the SHA-256 of each of the three original files and rejects changes until they have been reviewed. Use `--output path/to/orders.csv` to write to a different existing folder. The script writes `targets.csv` alongside it.

1. Skip blank order headers, validate order IDs, parse day-first dates and retain the original geographic labels. There are 500 orders between April 2018 and March 2019 across 19 state and union territory labels. This sample covers only part of India.
2. Join 1,500 order lines to their headers by order ID. Sum positive units and gross amounts and retain signed profit. Convert currency to integer paise before summing. Drop customer names, city and order IDs.
3. Group the same lines by month and category. Reconcile all 36 keys against the target sheet. The targets have no state breakdown, so comparisons cover all markets.

## Output tables

| File | Row | Columns |
|---|---|---|
| [orders.csv](orders.csv) | One order | order_date (ISO), state, units, gross_paise, profit_paise |
| [targets.csv](targets.csv) | One category in one month | month (YYYY-MM), category, sales_paise, profit_paise, target_paise |

Both tables describe the same ₹4,31,502 in gross sales and ₹23,955 in profit. **Do not add sales across tables.** Orders contain 5,615 units and the three categories have ₹4,35,900 in combined sales targets. An order can span categories.

| File | SHA-256 |
|---|---|
| orders.csv | `63711b127ffbdfc7055ebe3f8411bd516ca048532ccab03629b4a6b7a87bbc32` |
| targets.csv | `f8535e300a560813faa377a7c1e21336d4405b562c0d3343f2ce1fe06543ef69` |
