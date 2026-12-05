#!/usr/bin/env python3
"""Fetch, validate, and render source-dated values into IonicRide static HTML."""
import argparse
import calendar
import concurrent.futures
import datetime as dt
import html
import json
import math
from pathlib import Path
import re
import urllib.parse
import urllib.request

DAY = 86400
GST = dt.timezone(dt.timedelta(hours=4), "GST")
UTC = dt.timezone.utc
AED, OZ = 3.6725, 31.1034768
CODES = "PKR INR PHP USD EUR GBP BDT NPR EGP LKR SAR OMR QAR KWD BHD CAD AUD THB".split()
PRAYERS = "Imsak Fajr Sunrise Dhuhr Asr Maghrib Isha".split()
TIMING = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")
SEED = re.compile(r'<script id="ir-snapshot" type="application/json">([^<]*)</script>\s*')

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "IonicRide-ToolSnapshot/1", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as response:
        body = response.read(2_000_001)
    if len(body) > 2_000_000:
        raise ValueError("Provider response exceeds size limit")
    return json.loads(body)

def timestamp(text):
    if not isinstance(text, str) or not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)", text):
        raise ValueError("Unrecognized provider timestamp")
    return dt.datetime.fromisoformat(text.replace("Z", "+00:00"))

def valid_num(value):
    return type(value) in (float, int) and math.isfinite(value) and 0 < value <= 10_000_000

def normalize_metal(metal, data, now):
    if data.get("currency") != "USD" or data.get("symbol") != metal or not valid_num(data.get("price")):
        raise ValueError(f"Invalid {metal} payload")
    if not -300 <= (now - timestamp(data.get("updatedAt"))).total_seconds() <= 7*DAY:
        raise ValueError(f"{metal} quote is stale or future-dated")
    return {k: data[k] for k in ("price", "updatedAt")}

def normalize_fx(payload, now):
    rates = {}
    today = now.astimezone(GST).date()
    if not isinstance(payload, list):
        raise ValueError("Invalid exchange rate response")
    for row in payload:
        code = row.get("quote")
        if row.get("base") != "AED" or code not in CODES or not valid_num(row.get("rate")):
            continue
        date = dt.date.fromisoformat(row["date"])
        if date.isoformat() != row["date"] or not 0 <= (today-date).days < 8:
            continue
        if code not in rates or row["date"] >= rates[code]["date"]:
            rates[code] = {k: row[k] for k in ("base", "quote", "date", "rate")}
    if not rates:
        raise ValueError("No current exchange rate observations")
    return rates

def normalize_month(payload, year, month):
    if payload.get("code") != 200:
        raise ValueError("Prayer timetable response indicates error")
    rows = []
    for record in payload["data"]:
        meta = record["meta"]
        if meta["method"]["id"] != 16 or meta["timezone"] != "Asia/Dubai":
            raise ValueError("Unexpected prayer method or timezone")
        g, h = record["date"]["gregorian"], record["date"]["hijri"]
        date = dt.date(int(g["year"]), g["month"]["number"], int(g["day"]))
        if (date.year, date.month) != (year, month):
            raise ValueError("Wrong calendar month")
        hijri = f"{h['day']} {h['month']['en']} {h['year']}"
        if not 5 < len(hijri) < 80 or any(c in hijri for c in '<>&'):
            raise ValueError("Invalid Hijri label")
        times = [record["timings"][p].split()[0] for p in PRAYERS]
        if not all(TIMING.fullmatch(t) for t in times) or times != sorted(times) or times[-2] <= times[1]:
            raise ValueError("Invalid or disordered prayer timings")
        rows.append([date.isoformat(), hijri, *times])
    rows.sort()
    expected = [dt.date(year, month, i).isoformat() for i in range(1, calendar.monthrange(year, month)[1]+1)]
    if [row[0] for row in rows] != expected:
        raise ValueError("Incomplete or duplicate prayer dates")
    return rows

def attrs(text):
    return dict(re.findall(r'([\w-]+)="([^"]*)"', text))

def setid(source, ident, content):
    pat = re.compile(r'(<(?P<tag>[a-z][\w-]*)\b[^>]+\bid="' + re.escape(ident) + r'"[^>]*>).*?(</(?P=tag)>)', re.S)
    return pat.sub(lambda m: m[1] + content + m[3], source, count=1)

def get_seed(source):
    match = SEED.search(source)
    return json.loads(match[1]) if match else {}

def seed_html(source, value, anchor, label, when, pos="span"):
    safe = json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    source = SEED.sub("", source)
    script = f'<script id="ir-snapshot" type="application/json">{safe}</script>'
    if "</head>" not in source or 'id="' + anchor + '"' not in source:
        raise ValueError(f"Missing HTML insertion point: {anchor}")
    source = source.replace("</head>", script + "</head>", 1)
    source = re.sub(r'\s*<time id="ir-snapshot-stamp"[^>]*>[^<]*</time>', "", source)
    stamp = f'<time id="ir-snapshot-stamp" datetime="{when.isoformat()}">{html.escape(label)}</time>'
    pat = re.compile(r'(<'+pos+r'\b[^>]*\bid="'+re.escape(anchor)+r'"[^>]*>.*?</'+pos+r'>)', re.S)
    source, count = pat.subn(lambda m: m[1] + " " + stamp, source, count=1)
    if count != 1:
        raise ValueError(f"Snapshot stamp not inserted: {anchor}")
    return source

def date_label(d):
    return f"{d.day} {d:%b %Y}"

def stamp(when):
    local = when.astimezone(GST)
    return f"Updated {local:%H:%M} GST · {date_label(local.date())}"

def refresh_attr(source, name, value):
    pat = re.compile(r'(<(?P<tag>span|td|strong)\b(?P<attrs>[^>]*\b'+name+r'="[^"]+"[^>]*)>)[^<]*(</(?P=tag)>)')
    return pat.sub(lambda m: m[1] + html.escape(value(attrs(m["attrs"]))) + m[4], source)

def render_metal(source, quotes, primary, now):
    def value(a):
        quote = quotes.get(a["data-metal"])
        if not quote:
            return "—"
        weight = float(a.get("data-weight", "1"))
        purity = float(a.get("data-purity", "1")) * float(a.get("data-karat", "24")) / 24
        return f"{quote['price'] * AED / OZ * weight * purity:,.2f}"
    source = refresh_attr(source, "data-metal", value)
    for m, quote in quotes.items():
        t = timestamp(quote["updatedAt"])
        stale = " · last available quote" if (now - t).total_seconds() > 3600 else ""
        let = t.astimezone(GST)
        source = setid(source, f"time-{m}", f"Feed: {let:%H:%M} GST · {date_label(let.date())}{stale}")
    if primary == "XAG" and all(m in quotes for m in ("XAU", "XAG")):
        a, b = quotes["XAU"], quotes["XAG"]
        if abs((timestamp(a["updatedAt"]) - timestamp(b["updatedAt"])).total_seconds()) <= 3600:
            source = setid(source, "ratio", f"{a['price']/b['price']:,.2f} : 1")
            source = setid(source, "ratio-status", "Both source quotes are within one hour of each other.")
        else:
            source = setid(source, "ratio", "—")
            source = setid(source, "ratio-status", "Both quotes must be available and within one hour of each other.")
    # Use the primary metal's observation, never the job clock, to label market data.
    when = timestamp(quotes[primary]["updatedAt"])
    return seed_html(source, {"quotes": quotes}, "time-"+primary, "· "+stamp(when), when)

def rf(value):
    return f"{value:,.{5 if abs(value)<1 else 4}f}"

def render_fx(source, rates, now):
    source = refresh_attr(source, "data-currency", lambda a: currency_value(a, rates))
    source = refresh_attr(source, "data-date", lambda a: rates.get(a["data-date"], {}).get("date", "Unavailable"))
    am = re.search(r'<input\b[^>]*\bid="amount"[^>]*>', source)
    selects = []
    for ident in ("from", "to"):
        select = re.search(r'<select\b[^>]*\bid="' + ident + r'"[^>]*>(.*?)</select>', source, re.S)
        opt = re.search(r'<option\b[^>]*\bselected\b[^>]*>', select[1]) if select else None
        selects.append(attrs(opt[0]).get("value") if opt else None)
    a, b = selects
    values = {"AED": 1, **{k: r["rate"] for k, r in rates.items()}}
    if am and a in values and b in values:
        amount = float(attrs(am[0])["value"])
        rate = values[b]/values[a]
        source = setid(source, "conversion-label", f"{amount:,.2f} {a} equals")
        source = setid(source, "conversion-total", f"{amount*rate:,.2f} {b}")
        source = setid(source, "conversion-rate", f"1 {a} = {rf(rate)} {b}")
        source = setid(source, "conversion-date", "Same currency · no rate required" if a == b else
                       " · ".join(f"{c}: {rates[c]['date']}" for c in (a,b) if c!="AED"))
    source = setid(source, "feed-status", "Reference rates shown · see each observation date")
    old = get_seed(source)
    # Preserve the checked-at stamp if the underlying references did not change.
    previous_rows = {r["quote"]:r for r in old.get("fx", [])}
    when = timestamp(old["publishedAt"]) if previous_rows==rates and old.get("publishedAt") else now
    return seed_html(source, {"fx":list(rates.values()), "publishedAt":when.isoformat(timespec="seconds")},
                     "feed-status" if 'id="feed-status"' in source else "refresh",
                     "· " + stamp(when) + " · reference snapshot",
                     when, "span" if 'id="feed-status"' in source else "button")

def currency_value(a, rates):
    row = rates.get(a["data-currency"])
    if not row:
        return "—"
    value = row["rate"]
    if a.get("data-inverse"):
        value = 1/value
    amount = float(a["data-amount"])
    return rf(value) if amount == 1 else f"{amount*value:,.2f}"

def clock(s):
    h, m = map(int, s.split(":"))
    return f"{h%12 or 12}:{m:02d} {'AM' if h<12 else 'PM'}"

def minutes(s):
    h, m = map(int, s.split(":"))
    return h*60+m

def render_prayer(source, rows, compared, today, city, now):
    r = next(x for x in rows if x[0] == today.isoformat())
    label = date_label(today)
    duration = minutes(r[7])-minutes(r[3])
    ids = {
        **{"p-"+key:clock(t) for key,t in zip(PRAYERS,r[2:]) if key!="Imsak"},
        "fast-imsak":clock(r[2]), "fast-fajr":clock(r[3]), "fast-iftar":clock(r[7]),
        "fast-duration":f"Fast length: {duration//60}h {duration%60:02d}m",
        "daily-date":f"{label} · {r[1]} AH (calculated)",
        "daily-status":f"Calculated city-centre timetable · {label}",
        "month-status":f"Calculated timetable · {today:%B %Y} · UTC+4",
        "compare-date":f"{label} · city centres · GST",
        "compare-status":"Separate city-centre calculations for each emirate; local timings may differ."
    }
    for name, value in ids.items():
        source = setid(source, name, html.escape(value))
    source = re.sub(r'(<input\b[^>]*\bid="prayer-date"[^>]*\bvalue=")[^"]*(")', lambda m: m[1]+r[0]+m[2], source)
    lines = []
    for row in rows:
        day = dt.date.fromisoformat(row[0])
        cells = [date_label(day), f"{day:%a}", row[1], *map(clock,row[2:])]
        lines.append(('<tr class="highlight">' if day==today else '<tr>')+
                     "".join("<td>"+html.escape(v)+"</td>" for v in cells)+"</tr>")
    source = setid(source, "month-rows", "".join(lines))
    for slug, c in compared.items():
        pat = re.compile(r'(<tr data-city="'+re.escape(slug)+r'">\s*<th\b.*?</th>).*?(</tr>)', re.S)
        vals = c[3:]+c[2:3]
        source = pat.sub(lambda m: m[1]+"".join("<td>"+clock(v)+"</td>" for v in vals)+m[2], source, count=1)
    old = get_seed(source)
    current = {"day":r[0],"city":city,"rows":rows,"compared":compared}
    # Prayer calculations are date-based. Do not write a new time stamp for identical data.
    when = timestamp(old["publishedAt"]) if old.get("prayer")==current and old.get("publishedAt") else now
    return seed_html(source, {"prayer":current,"publishedAt":when.isoformat(timespec="seconds")},
                     "daily-status", "· " + stamp(when) + " · timetable snapshot", when, "p")

def write_if_changed(path, new, dry_run):
    if path.read_text() == new:
        return False
    if not dry_run:
        path.write_text(new)
    return True

def update(root, now, fetcher=fetch, dry_run=False):
    today = now.astimezone(GST).date()
    changes, warnings = [], []
    last_good = {m:{} for m in ("XAU","XAG")}
    metal_paths = {"XAU":root/"gold/index.html","XAG":root/"silver/index.html"}
    for path in metal_paths.values():
        old = get_seed(path.read_text()).get("quotes", {})
        for m in last_good:
            if m in old and (not last_good[m] or timestamp(old[m]["updatedAt"]) > timestamp(last_good[m]["updatedAt"])):
                last_good[m] = old[m]
    # Public endpoints only. No API credentials used or transmitted.
    fx_url = "https://api.frankfurter.dev/v2/rates?" + urllib.parse.urlencode({"base":"AED", "quotes":",".join(CODES)}, safe=",")
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        fx = pool.submit(fetcher, fx_url)
        metals = {m:pool.submit(fetcher,"https://api.gold-api.com/price/"+m) for m in last_good}
        prayer_store = json.loads((root/"prayer/assets/initial-data.json").read_text())
        cities = prayer_store["cities"]
        month = today.strftime("%Y-%m")
        # A published monthly calculation is already valid for every day in that
        # month. Fetch a city again only when the required month is missing.
        def month_req(city):
            _,_,lat,lon = city
            params = urllib.parse.urlencode({"latitude":lat,"longitude":lon,"method":16,"school":0,"calendarMethod":"UAQ","timezonestring":"Asia/Dubai"})
            return normalize_month(fetcher(f"https://api.aladhan.com/v1/calendar/{today.year}/{today.month}?"+params), today.year, today.month)
        current = {}
        pending = {}
        for city in cities:
            stored = prayer_store["months"].get(city[0],{}).get(month,[])
            if len(stored)==calendar.monthrange(today.year,today.month)[1] and all(
                len(r)==9 and r[0]==f"{month}-{i:02d}" and all(TIMING.fullmatch(x) for x in r[2:])
                for i,r in enumerate(stored,1)
            ):
                current[city[0]]=stored
            else:
                pending[city[0]]=pool.submit(month_req,city)
        for m, future in metals.items():
            try:
                new = normalize_metal(m, future.result(), now)
                if not last_good[m] or timestamp(new["updatedAt"]) >= timestamp(last_good[m]["updatedAt"]):
                    last_good[m] = new
            except (ValueError, OSError, TypeError, KeyError, AttributeError) as e:
                warnings.append(f"{m}: last published quote retained ({type(e).__name__})")
        quotes = {k:v for k,v in last_good.items() if v}
        for m, path in metal_paths.items():
            if m in quotes:
                source = path.read_text()
                # No churn when nothing from the provider changed.
                if get_seed(source).get("quotes") != quotes and write_if_changed(path,render_metal(source,quotes,m,now),dry_run):
                    changes.append(path)
        try:
            new_rates = normalize_fx(fx.result(),now)
            for path in sorted((root/"currency").rglob("index.html")):
                source = path.read_text()
                old_rates = {r["quote"]:r for r in get_seed(source).get("fx",[]) if
                             0 <= (today-dt.date.fromisoformat(r["date"])).days < 8}
                rates = old_rates | {k:v for k,v in new_rates.items() if k not in old_rates or
                                     v["date"]>=old_rates[k]["date"]}
                if write_if_changed(path,render_fx(source,rates,now),dry_run):
                    changes.append(path)
        except (ValueError, OSError, TypeError, KeyError, AttributeError) as e:
            warnings.append(f"Currency: last published rates retained ({type(e).__name__})")
        for slug, future in pending.items():
            try:
                current[slug] = future.result()
            except (ValueError, OSError, TypeError, KeyError, AttributeError) as e:
                warnings.append(f"{slug}: last dated prayer timetable retained ({type(e).__name__})")
        if len(current)==len(cities):
            compared = {s:rows[today.day-1] for s,rows in current.items()}
            for s, rows in current.items():
                path = root/"prayer"/(s+"/index.html" if s!="dubai" else "index.html")
                if write_if_changed(path,render_prayer(path.read_text(),rows,compared if s=="dubai" else {},today,s,now),dry_run):
                    changes.append(path)
            for s, rows in current.items():
                months=prayer_store["months"].setdefault(s,{})
                months[month]=rows
                # Retain dedicated Ramadan months and the current/previous calendar month.
                prev=(today.replace(day=1)-dt.timedelta(days=1)).strftime("%Y-%m")
                prayer_store["months"][s]={k:v for k,v in months.items() if k in {month,prev,"2027-02","2027-03"}}
            data = json.dumps(prayer_store,ensure_ascii=False,separators=(",",":"))
            path=root/"prayer/assets/initial-data.json"
            if write_if_changed(path,data,dry_run):
                changes.append(path)
        else:
            warnings.append("Prayer: last complete city set retained; partial city data not published")
    return changes, warnings

def check_production(root):
    for page in ("gold", "silver", "currency", "prayer"):
        req = urllib.request.Request(f"https://ionicride.com/{page}/", headers={
            "User-Agent":"IonicRide-ToolSnapshot/1","Cache-Control":"no-cache",
        })
        try:
            with urllib.request.urlopen(req, timeout=15) as response:
                live = response.read(2_000_000).decode("utf-8")
            if get_seed(live) != get_seed((root/page/"index.html").read_text()):
                print(f"Production is behind the repository snapshot on /{page}/")
                return 3
        except (OSError, ValueError):
            return 2
    print("Live HTML already contains the current repository snapshots.")
    return 0

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--dry-run",action="store_true")
    parser.add_argument("--check-production",action="store_true")
    args=parser.parse_args()
    if args.check_production:
        raise SystemExit(check_production(args.root.resolve()))
    changes,warnings=update(args.root.resolve(),dt.datetime.now(UTC),dry_run=args.dry_run)
    for msg in warnings:
        print("Warning:",msg)
    print(f"{'Would update' if args.dry_run else 'Updated'} {len(changes)} snapshot files")
    for path in changes:
        print(path.relative_to(args.root.resolve()))
    if not changes and warnings:
        print("No clean updates; previously published figures retain their source date.")
