#!/usr/bin/env python3
"""Extract a verified, allowed public Ministry commodity snapshot; no hidden endpoints."""
import argparse, json, re, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from urllib.parse import urlparse
from bs4 import BeautifulSoup

SOURCE = "https://www.moet.gov.ae/en/web/guest/essential-goods-prices-platform"
UA = "IonicRideBot/1.0 (+https://ionicride.com/contact-us/)"
ESSENTIAL = re.compile(r"bread|chicken|oil|flour|rice|milk|yogurt|yoghurt|labneh|sugar|egg|lentil|chickpea|bean|peas|legume|butter|cheese", re.I)
PAIR = re.compile(r"([\d,.]+)\s*AED\s*([\d,.]+)\s*(KG|L|PCS?|NUMBER|NO|NOS|PIECE[S]?)\b", re.I)
UNITS = {"kg":"kg","l":"L","pc":"pcs","pcs":"pcs","number":"pcs","no":"pcs","nos":"pcs","piece":"pcs","pieces":"pcs"}
def parse(html):
    soup=BeautifulSoup(html,"html.parser")
    table=None
    for candidate in soup.find_all("table"):
        head=candidate.find("tr")
        if not head: continue
        cols=[c.get_text(" ",strip=True) for c in head.find_all(["th","td"])]
        if len(cols)>=10 and cols[1].casefold()=="commodity" and cols[2].casefold()=="units":
            table=candidate;break
    if table is None: raise ValueError("Ministry commodity table missing")
    stores=cols[3:]
    if len(set(stores))!=len(stores): raise ValueError("Duplicate retailer headings")
    data=[];seen=set();excluded=[]
    for row in table.find_all("tr")[1:]:
        cells=[c.get_text(" ",strip=True) for c in row.find_all(["td","th"])]
        if len(cells)<2 or not ESSENTIAL.search(cells[1]): continue
        if len(cells)!=len(cols): raise ValueError("Unexpected row width: "+cells[1])
        name=cells[1];unit=UNITS.get(cells[2].lower())
        if not unit or name in seen: raise ValueError("Unexpected unit or duplicate commodity")
        seen.add(name);prices=[]
        for retailer, raw in zip(stores,cells[3:]):
            if raw.strip() in ("","-","—","N/A"): prices.append(None);continue
            m=PAIR.fullmatch(raw)
            if not m: raise ValueError("Unrecognized price/pack: "+raw[:100])
            price,qty=(float(x.replace(",","")) for x in m.groups()[:2])
            if not 0<price<=100000 or not 0<qty<=10000:
                raise ValueError("Invalid price or quantity")
            if UNITS[m[3].lower()]!=unit:
                excluded.append({"commodity":name,"retailer":retailer,"reason":"incompatible unit","raw":raw})
                prices.append(None);continue
            prices.append([qty,price])
        data.append([name,unit,prices])
    if len(data)<8 or sum(sum(x is not None for x in d[2]) for d in data)<40:
        raise ValueError("Insufficient source coverage; refusing replacement")
    dates=re.findall(r"Last Updated:\s*([A-Za-z]{3,9}\s+\d{1,2},\s+\d{4})",soup.get_text(" ",strip=True),re.I)
    if not dates: raise ValueError("Missing dashboard data date")
    date=None
    for fmt in ("%b %d, %Y","%B %d, %Y"):
        try: date=datetime.strptime(dates[0],fmt).date().isoformat();break
        except ValueError: pass
    if not date: raise ValueError("Unknown data date")
    if date>datetime.now(timezone.utc).date().isoformat(): raise ValueError("Future source data date")
    return {"source":SOURCE,"dataDate":date,"retrievedAt":datetime.now(timezone.utc).isoformat(),"scope":"commodity-summary; no brand or branch","stores":stores,"data":data,"excluded":excluded}
def fetch():
    robots="https://www.moet.gov.ae/robots.txt"
    with urlopen(Request(robots,headers={"User-Agent":UA}),timeout=20) as r:
        if r.status!=200: raise ValueError("Robots policy unavailable")
        policy=RobotFileParser();policy.parse(r.read(500000).decode("utf-8").splitlines())
    if not policy.can_fetch(UA,SOURCE): raise ValueError("Robots policy does not permit source")
    with urlopen(Request(SOURCE,headers={"User-Agent":UA,"Accept":"text/html"}),timeout=30) as r:
        if urlparse(r.url).hostname!="www.moet.gov.ae": raise ValueError("Unexpected redirect")
        content=r.read(10_000_001)
        if len(content)>10_000_000: raise ValueError("Oversize response")
        return content
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--html",type=Path,help="Local source fixture; no network")
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--reuse-basis",help="Documented permission for automation and reuse, required for network mode")
    a=p.parse_args()
    if not a.html and not (a.reuse_basis or "").strip(): p.error("Network collection disabled without documented reuse basis")
    result=parse(a.html.read_bytes() if a.html else fetch())
    if a.output.exists():
        old=json.loads(a.output.read_text())
        if result["dataDate"]<old["dataDate"]: raise ValueError("Refusing older snapshot")
    a.output.parent.mkdir(parents=True,exist_ok=True)
    tmp=a.output.with_suffix(".tmp");tmp.write_text(json.dumps(result,indent=2)+"\n");tmp.replace(a.output)
    print(f"Validated {len(result['data'])} commodity rows, source date {result['dataDate']}")
if __name__=="__main__": main()
