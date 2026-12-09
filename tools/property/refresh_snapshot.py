#!/usr/bin/env python3
"""Build a reviewed, immutable DLD-derived snapshot from the upstream CC BY 4.0 export."""
import argparse,csv,hashlib,io,json,math,re,urllib.request
from datetime import date
from pathlib import Path
BASE="https://raw.githubusercontent.com/datadubai/dubai-real-estate-dld/"
SOURCE="Data Dubai (datadubai.ae), Continental Club Property — based on Dubai Land Department open data"
SPECS={
"communities":("communities","name slug url quality","n price_median psf_median psf_yoy offplan_share rent_median n_rents yield_pct",100),
"rents":("rents_by_community","name url","contracts rent_median yield_pct",90),
"bedrooms":("community_bedrooms","community community_slug code label quality url","n price_median psf_median sqft_median rent_median n_rents yield_pct",400),
"projects":("projects","pn name slug url status developer community quality completion_date","completion total_units n price_median psf_median offplan_share",600),
"market":("market_monthly","month","n median q1 q3 price n_sales",100),
"trends":("community_monthly","community community_slug month","n median price n_sales",5000),
"yields":("yields_by_community","name url","yield_pct segments contracts_used ready_sales_used",70)}
def get(url):
    req=urllib.request.Request(url,headers={"User-Agent":"IonicRide-Property-Research/1.0","Accept":"application/vnd.github+json"})
    with urllib.request.urlopen(req,timeout=30) as r:
        raw=r.read(20_000_001)
    if len(raw)>20_000_000: raise ValueError("Oversized source")
    return raw
def number(v):
    if not v.strip(): return None
    n=float(v)
    if not math.isfinite(n): raise ValueError("Invalid numeric data")
    return n
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",type=Path,required=True);p.add_argument("--minimum-date",type=date.fromisoformat,required=True);p.add_argument("--commit",help="Pin a specific upstream commit");a=p.parse_args()
    commit=a.commit or json.loads(get("https://api.github.com/repos/datadubai/dubai-real-estate-dld/commits/HEAD"))["sha"]
    if not re.fullmatch(r"[0-9a-f]{40}",commit): raise ValueError("Invalid upstream SHA")
    readme=get(BASE+commit+"/README.md").decode()
    if not re.search(r"(?m)^license:\s*cc-by-4\.0\s*$",readme): raise ValueError("Upstream licence not verified")
    m=re.search(r"Data through:\s*\*{0,2}\s*(\d{4}-\d{2}-\d{2})",readme,re.I)
    if not m: raise ValueError("Missing source date")
    asof=date.fromisoformat(m[1])
    if not a.minimum_date<=asof<=date.today(): raise ValueError("Older or future snapshot")
    result={};hashes={}
    for key,(file,strings,numerics,minimum) in SPECS.items():
        raw=get(BASE+commit+"/data/"+file+".csv")
        reader=csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
        fields=strings.split()+numerics.split()
        if not set(fields).issubset(reader.fieldnames or []): raise ValueError("Unexpected schema "+file)
        rows=[]
        for r in reader:
            if None in r or any(r[k] is None for k in fields): raise ValueError("Malformed CSV "+file)
            rows.append({**{k:r[k] for k in strings.split()},**{k:number(r[k]) for k in numerics.split()}})
        if len(rows)<minimum: raise ValueError("Insufficient coverage "+file)
        result[key]={"asOf":asof.isoformat(),"source":SOURCE,"license":"CC BY 4.0","rows":rows}
        hashes[file]=hashlib.sha256(raw).hexdigest()
    manifest={"asOf":asof.isoformat(),"source":SOURCE,"license":"CC BY 4.0","sourceUrl":"https://github.com/datadubai/dubai-real-estate-dld","methodology":"https://datadubai.ae/methodology/","upstreamCommit":commit,"sha256":hashes}
    if a.output.exists(): raise ValueError("Use a new output directory; no in-place replacement")
    a.output.mkdir(parents=True)
    for key,value in {**result,"manifest":manifest}.items():
        (a.output/(key+".json")).write_text(json.dumps(value,ensure_ascii=False,allow_nan=False),encoding="utf-8")
    print("Validated snapshot",asof,commit)
if __name__=="__main__":main()
