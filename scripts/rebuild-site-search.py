#!/usr/bin/env python3
"""Rebuild the canonical newsroom search inventory from local sitemap and HTML.
Run from the repository root: python scripts/rebuild-site-search.py
Requires lxml. Writes atomically and fails rather than silently omitting a route.
The historical search-index.json is kept as a partial emergency fallback.
"""
import argparse
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import unquote, urlsplit
from lxml import etree, html

ORIGIN = "https://ionicride.com"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
def route(value):
    u = urlsplit(value)
    if u.scheme != "https" or u.netloc != "ionicride.com" or u.query or u.fragment:
        raise ValueError("Unexpected sitemap URL: " + value)
    p = unquote(u.path)
    if not p.startswith("/") or "//" in p or ".." in p.split("/"):
        raise ValueError("Unsafe path: " + value)
    return u.path.rstrip("/") + "/"

def compact(value):
    return re.sub(r"\s+", " ", value).strip()

def rebuild(root):
    index = etree.parse(str(root / "sitemap_index.xml"))
    children = index.xpath("//s:sitemap/s:loc/text()", namespaces=NS)
    if not children:
        raise ValueError("No sitemap children")
    routes = []
    for child in children:
        c = urlsplit(child)
        if c.netloc != "ionicride.com" or not c.path.endswith(".xml") or "/" in c.path.lstrip("/"):
            raise ValueError("Unexpected child sitemap: " + child)
        sitemap = etree.parse(str(root / c.path.lstrip("/")))
        routes.extend(route(x) for x in sitemap.xpath("//s:url/s:loc/text()", namespaces=NS))
    if len(routes) != len({unquote(p) for p in routes}):
        raise ValueError("Duplicate canonical URLs in sitemap")
    rows = []
    for p in routes:
        f = root / p.lstrip("/") / "index.html"
        if not f.is_file():
            f = root / unquote(p).lstrip("/") / "index.html"
        if not f.is_file():
            raise FileNotFoundError(f)
        doc = html.parse(str(f))
        canon = doc.xpath('//link[contains(concat(" ",normalize-space(@rel)," ")," canonical ")]/@href')
        if len(canon) != 1 or unquote(route(canon[0])) != unquote(p):
            raise ValueError("Canonical mismatch: " + p)
        robot = " ".join(doc.xpath('//meta[translate(@name,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="robots"]/@content')).lower()
        if "noindex" in robot:
            raise ValueError("Sitemap page contains noindex: " + p)
        title = compact(" ".join(doc.xpath("//title/text()")))
        desc = compact(" ".join(doc.xpath('//meta[translate(@name,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")="description"]/@content')))
        if not title:
            raise ValueError("Missing title: " + p)
        main = (doc.xpath("//main") or doc.xpath("//body"))[0]
        headings = compact(" ".join(main.xpath(".//h1//text() | .//h2//text() | .//h3//text()")))[:1400]
        for node in main.xpath(".//script|.//style|.//noscript|.//nav|.//header|.//footer"):
            if node.getparent() is not None:
                node.drop_tree()
        body = compact(" ".join(main.itertext()))[:4200]
        rows.append({"url":p,"title":title,"description":desc,"keywords":headings,"text":body})
    return rows

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    ap.add_argument("--output", type=Path)
    args = ap.parse_args()
    out = args.output or args.root / "assets/newsroom-search.v2.json"
    rows = rebuild(args.root)
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=out.parent, delete=False) as tmp:
        json.dump(rows,tmp,ensure_ascii=False,separators=(",",":"))
        temp = tmp.name
    os.replace(temp,out)
    print(f"Search index: {len(rows)} canonical sitemap routes")
if __name__ == "__main__":
    main()
