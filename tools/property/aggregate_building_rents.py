#!/usr/bin/env python3
"""Aggregate verified building-linked DLD rental records, never guess building identity."""
import argparse,csv,json,statistics
from collections import defaultdict
from datetime import date
from pathlib import Path
from decimal import Decimal,InvalidOperation
REQUIRED={"contract_id","building_id","building_name","area","bedrooms","property_usage","no_of_prop","annual_amount","registration_date"}
def aggregate(path,start,end):
    groups=defaultdict(list);seen={};invalid=0
    with open(path,encoding="utf-8-sig",newline="") as f:
        reader=csv.DictReader(f)
        if not REQUIRED.issubset(reader.fieldnames or []): raise ValueError("Missing verified building-linked fields; do not infer identity from project name")
        for i,r in enumerate(reader,2):
            try:
                day=date.fromisoformat(r["registration_date"])
                if not start<=day<=end or r["property_usage"].strip().casefold()!="residential" or int(r["no_of_prop"])!=1: continue
                amount=Decimal(r["annual_amount"])
                if not amount.is_finite() or not 1000<=amount<=10000000: raise ValueError("implausible amount")
                key=tuple(r[k].strip() for k in ("building_id","building_name","area","bedrooms"))
                cid=r["contract_id"].strip()
                if not all(key) or not cid: raise ValueError("missing identity")
            except (ValueError,InvalidOperation,AttributeError,TypeError):
                invalid+=1;continue
            record=(key,amount,day)
            if cid in seen and seen[cid]!=record: raise ValueError("Conflicting contract ID: resolve before aggregation")
            seen[cid]=record
    for key,amount,day in seen.values(): groups[key].append(amount)
    rows=[dict(building_id=k[0],building=k[1],area=k[2],bedrooms=k[3],median=float(statistics.median(vals)),contracts=len(vals),period_start=start.isoformat(),period_end=end.isoformat()) for k,vals in groups.items() if len(vals)>=10]
    return {"source":"DLD verified building-linked residential contracts","rows":sorted(rows,key=lambda r:(r["area"],r["building"],r["bedrooms"])),"invalid_rows":invalid,"minimum_contracts":10}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("csv",type=Path);p.add_argument("output",type=Path);p.add_argument("--start",required=True,type=date.fromisoformat);p.add_argument("--end",required=True,type=date.fromisoformat);p.add_argument("--verified-source",required=True,help="Documented DLD source and verified building identity mapping")
    a=p.parse_args()
    if a.start>a.end or a.end>date.today() or not a.verified_source.strip(): p.error("Invalid period or source")
    result=aggregate(a.csv,a.start,a.end);result["source_evidence"]=a.verified_source
    if not result["rows"]: raise SystemExit("No groups with sufficient verified contracts")
    a.output.write_text(json.dumps(result,indent=2),encoding="utf-8")
