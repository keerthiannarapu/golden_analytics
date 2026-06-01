"""Ingest Vendor-Payments xlsx into SQLite + summary JSON."""
import json
import os
import sqlite3

import pandas as pd

path = "Vendor-Payments_2021-23.xlsx"
print("Loading data...")
dfs = []
for sheet in ["FY 2022", "FY 2023"]:
    df = pd.read_excel(path, sheet_name=sheet)
    dfs.append(df)
df = pd.concat(dfs, ignore_index=True)

for col in ["Agency", "Category", "SubCategory", "Vendor", "Object"]:
    if col in df.columns:
        df[col] = df[col].astype(str).str.strip()

print(f"Total rows: {len(df)}")

os.makedirs("data", exist_ok=True)
db_path = "data/payments.db"
if os.path.exists(db_path):
    os.remove(db_path)
conn = sqlite3.connect(db_path)
df.to_sql("payments", conn, index=False, if_exists="replace")
conn.executescript("""
CREATE INDEX idx_agency ON payments(Agency);
CREATE INDEX idx_vendor ON payments(Vendor);
CREATE INDEX idx_category ON payments(Category);
CREATE INDEX idx_fy ON payments(FY);
CREATE INDEX idx_fmonth ON payments(FMonth);
""")
conn.commit()

summary = {
    "by_fy": [
        {"fy": r[0], "total": r[1], "transactions": r[2]}
        for r in conn.execute(
            "SELECT FY, SUM(Amount), COUNT(*) FROM payments GROUP BY FY ORDER BY FY"
        ).fetchall()
    ],
    "top_agencies": [
        {"agency": r[0], "total": r[1]}
        for r in conn.execute(
            "SELECT Agency, SUM(Amount) FROM payments GROUP BY Agency ORDER BY 2 DESC LIMIT 15"
        ).fetchall()
    ],
    "top_categories": [
        {"category": r[0], "total": r[1]}
        for r in conn.execute(
            "SELECT Category, SUM(Amount) FROM payments GROUP BY Category ORDER BY 2 DESC LIMIT 12"
        ).fetchall()
    ],
    "top_vendors": [
        {"vendor": r[0], "total": r[1]}
        for r in conn.execute(
            "SELECT Vendor, SUM(Amount) FROM payments GROUP BY Vendor ORDER BY 2 DESC LIMIT 20"
        ).fetchall()
    ],
    "monthly_trends": [
        {"fy": r[0], "month": r[1], "total": r[2]}
        for r in conn.execute(
            "SELECT FY, FMonth, SUM(Amount) FROM payments GROUP BY FY, FMonth ORDER BY FY, FMonth"
        ).fetchall()
    ],
    "agencies": [r[0] for r in conn.execute("SELECT DISTINCT Agency FROM payments ORDER BY Agency")],
    "categories": [r[0] for r in conn.execute("SELECT DISTINCT Category FROM payments ORDER BY Category")],
    "grand_total": conn.execute("SELECT SUM(Amount) FROM payments").fetchone()[0],
    "total_transactions": conn.execute("SELECT COUNT(*) FROM payments").fetchone()[0],
    "unique_vendors": conn.execute("SELECT COUNT(DISTINCT Vendor) FROM payments").fetchone()[0],
}

with open("data/summary.json", "w") as f:
    json.dump(summary, f, indent=2)

conn.close()
print("Done.")
