#!/usr/bin/env python3
"""Validate selected, rights-documented grocery observations; no network calls."""
import csv, json, sys
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo
from datetime import datetime

FIELDS = ("groupId", "productId", "productName", "brand", "packSize", "channel", "retailer", "emirate", "branch", "price", "observedAt", "sourceUrl", "rights", "rightsEvidence")
EMIRATES = {"Dubai","Abu Dhabi","Sharjah","Ajman","Fujairah","Ras Al Khaimah","Umm Al Quwain"}
RIGHTS = {"own-observation","licensed-open-data","licensed-feed"}

def convert(catalog_path, input_path, output_path):
    catalog = {p["id"] for p in json.loads(Path(catalog_path).read_text(encoding="utf-8"))}
    today = datetime.now(ZoneInfo("Asia/Dubai")).date()
    records, identities, seen = [], {}, set()
    excluded = 0
    with open(input_path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise ValueError("Missing required CSV columns")
        for i, row in enumerate(reader, 2):
            r = {k: (row.get(k) or "").strip() for k in FIELDS}
            if r["groupId"] not in catalog:
                excluded += 1
                continue
            try:
                if not all(r.values()):
                    raise ValueError("empty required field")
                if not r["productId"].startswith(r["groupId"]+"--") or r["productId"].endswith("--"):
                    raise ValueError("invalid exact product ID")
                if r["channel"] not in {"physical-branch", "online", "historical"}:
                    raise ValueError("invalid observation channel")
                if r["channel"] == "physical-branch" and r["branch"].casefold() in {"online", "unknown", "n/a", "all", "unspecified"}:
                    raise ValueError("specific physical branch required")
                if r["emirate"] not in EMIRATES or r["rights"] not in RIGHTS:
                    raise ValueError("invalid emirate or rights basis")
                source = urlparse(r["sourceUrl"])
                if source.scheme != "https" or not source.netloc:
                    raise ValueError("HTTPS source required")
                d = date.fromisoformat(r["observedAt"])
                if d > today or d.isoformat() != r["observedAt"]:
                    raise ValueError("invalid observation date")
                p = Decimal(r["price"])
                if not p.is_finite() or p <= 0 or p > 100000 or p != p.quantize(Decimal("0.01")):
                    raise ValueError("invalid AED price")
                r["price"] = float(p)
                identity = (r["groupId"], r["productName"], r["brand"], r["packSize"])
                if r["productId"] in identities and identities[r["productId"]] != identity:
                    raise ValueError("conflicting product identity")
                identities[r["productId"]] = identity
                key = (r["productId"], " ".join(r["retailer"].split()).casefold(), r["emirate"],
                       " ".join(r["branch"].split()).casefold(), r["channel"], r["observedAt"])
                if key in seen:
                    raise ValueError("duplicate observation")
                seen.add(key)
                records.append(r)
            except (ValueError, InvalidOperation) as exc:
                raise ValueError(f"CSV row {i}: {exc}") from exc
    if not records:
        raise ValueError("No valid observations for selected grocery groups")
    output = Path(output_path)
    tmp = output.with_suffix(output.suffix + ".tmp")
    tmp.write_text(json.dumps(records, ensure_ascii=False, indent=2)+"\n",encoding="utf-8")
    tmp.replace(output)
    print(f"Imported {len(records)} observations; excluded {excluded} out-of-scope rows.")
if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("Usage: import_prices.py catalog.json observations.csv output.json")
    try:
        convert(*sys.argv[1:])
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))
