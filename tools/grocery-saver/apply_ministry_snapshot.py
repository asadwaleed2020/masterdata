#!/usr/bin/env python3
"""Apply a reviewed Ministry summary snapshot to the noindex preview only."""
import argparse, json, re, math
from datetime import date
from pathlib import Path
SOURCE="https://www.moet.gov.ae/en/web/guest/essential-goods-prices-platform"
def apply(snapshot, html):
    if snapshot.get("source")!=SOURCE or snapshot.get("scope")!="commodity-summary; no brand or branch":
        raise ValueError("Unexpected source or scope")
    day=date.fromisoformat(snapshot["dataDate"])
    if day>date.today(): raise ValueError("Future source date")
    if 'noindex,nofollow' not in html: raise ValueError("Refusing to edit a public page")
    stores=snapshot["stores"]; data=snapshot["data"]
    if len(stores)<10 or len(set(stores))!=len(stores) or not all(isinstance(s,str) and s.strip() for s in stores):
        raise ValueError("Invalid retailer headings")
    if len(data)<8 or len({r[0] for r in data})!=len(data): raise ValueError("Insufficient or duplicate commodity rows")
    count=0
    for name,unit,vals in data:
        if not isinstance(name,str) or not name.strip() or unit not in ("kg","L","pcs") or len(vals)!=len(stores):
            raise ValueError("Invalid commodity")
        for pair in vals:
            if pair is None: continue
            if len(pair)!=2 or any(type(x) not in (int,float) or not math.isfinite(x) or x<=0 for x in pair) or pair[0]>10000 or pair[1]>100000:
                raise ValueError("Invalid price or quantity")
            count+=1
    if count<40: raise ValueError("Insufficient price coverage")
    old=re.search(r'data-ministry-date="(\d{4}-\d{2}-\d{2})"',html)
    if old and day<date.fromisoformat(old.group(1)): raise ValueError("Older snapshot")
    def js(value): return json.dumps(value,ensure_ascii=True,separators=(",",":")).replace("<","\\u003c")
    result,n=re.subn(r'const stores=\[.*?\];const data=\[\[.*?\]\];const by=',lambda _:f"const stores={js(stores)};const data={js(data)};const by=",html,count=1,flags=re.S)
    if n!=1: raise ValueError("Preview data block not found")
    notice=f'<div class="notice" data-ministry-date="{day.isoformat()}">Ministry dashboard data date: {day.isoformat()}. {count} historical/dated commodity price entries; not live offers. Individual observation dates, brands and branches are not supplied. Dataset reuse scope must be verified before public release.</div>'
    result,n=re.subn(r'<div class="notice"(?: data-ministry-date="[^"]*")?>[^<]*Ministry dashboard data[^<]*</div>',lambda _:notice,result,count=1)
    if n!=1: raise ValueError("Ministry notice not found")
    return result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("snapshot",type=Path);p.add_argument("preview",type=Path);p.add_argument("--reviewed",action="store_true");a=p.parse_args()
    if not a.reviewed: p.error("Review data and reuse basis before applying")
    result=apply(json.loads(a.snapshot.read_text()),a.preview.read_text())
    temp=a.preview.with_suffix(".tmp");temp.write_text(result,encoding="utf-8");temp.replace(a.preview)
