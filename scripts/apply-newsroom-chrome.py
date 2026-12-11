#!/usr/bin/env python3
"""Roll the homepage newsroom masthead/footer out to known modern pages.

The homepage is the source of truth. Its paired newsroom comment markers
bracket each complete fragment, including any drawer or skip-link sibling.
No WordPress exports, guide body HTML, existing CSS, or scripts are rewritten.
"""
from __future__ import annotations

import argparse
import html
from html.parser import HTMLParser
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
CSS = "/assets/newsroom.v1.css"
JS = "/assets/newsroom.v1.js"
TOOLS = ("gold", "silver", "currency", "parking", "prayer", "salary", "finance", "tools", "ride-finder")
NEW_HUBS = ("cost-of-living", "transport", "utilities", "marine", "air-quality")
LEGACY_HUBS = ("news", "mobility", "reviews-hub", "guides", "buying-guides", "search")
VOID = frozenset("area base br col embed hr img input link meta param source track wbr".split())
OPTIONAL = frozenset("dd dt li option optgroup p rp rt td th tr tbody thead tfoot".split())
ROOT_LINKS = {"/", "/tools/", "/shopping/", "/news/", "/mobility/"}

def markers(kind: str) -> tuple[str, str]:
    return f"<!-- newsroom:{kind}:start -->", f"<!-- newsroom:{kind}:end -->"

def marked(content: str, kind: str) -> tuple[int, int] | None:
    a, b = markers(kind)
    if a not in content and b not in content:
        return None
    if content.count(a) != 1 or content.count(b) != 1:
        raise ValueError(f"Missing or duplicated newsroom {kind} markers")
    start = content.index(a)
    end = content.index(b, start+len(a))+len(b)
    return start, end

class Markup(HTMLParser):
    """Locate source ranges without reserializing pages or their scripts."""
    def __init__(self, content: str):
        super().__init__(convert_charrefs=False)
        self.content = content
        self.starts = [0, *(m.end() for m in re.finditer(r"\n", content))]
        self.stack = []
        self.nodes = []
        self.feed(content)
        self.close()

    def pos(self) -> int:
        line, col = self.getpos()
        return self.starts[line-1]+col

    def start(self, tag, attrs, is_void):
        at = self.pos()
        start_end = at+len(self.get_starttag_text())
        if tag in OPTIONAL:
            if self.stack and self.stack[-1][0] == tag:
                self.stack.pop()
        if self.stack and self.stack[-1][0] == "p" and tag in {
            "address", "article", "aside", "blockquote", "div", "dl", "footer",
            "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "main",
            "nav", "ol", "p", "pre", "section", "table", "ul",
        }:
            self.stack.pop()
        entry = (tag, dict(attrs), at, start_end, self.stack[-1][0] if self.stack else "")
        if not is_void:
            self.stack.append(entry)
        else:
            self.nodes.append((*entry, start_end, start_end))

    def handle_starttag(self, tag, attrs):
        self.start(tag, attrs, tag in VOID)

    def handle_startendtag(self, tag, attrs):
        self.start(tag, attrs, True)

    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1, -1, -1):
            entry = self.stack[i]
            if entry[0] == tag:
                at = self.pos()
                end = self.content.index(">", at)+1
                self.nodes.append((*entry, at, end))
                del self.stack[i:]
                break

    def tagged(self, tag, *, parent=None):
        return sorted((e for e in self.nodes if e[0] == tag and (parent is None or e[4] == parent)), key=lambda e:e[2])

    def text(self, entry):
        return self.content[entry[2]:entry[6]]

    def inner(self, entry):
        return self.content[entry[3]:entry[5]]

def fragment(homepage, kind):
    bounds = marked(homepage, kind)
    if not bounds:
        raise ValueError(f"Homepage does not have newsroom {kind} markers")
    value = homepage[slice(*bounds)]
    elem = Markup(value).tagged(kind)
    if len(elem) != 1 or "ir-news-"+kind not in (elem[0][1].get("class") or "").split():
        raise ValueError(f"Homepage {kind} fragment must contain one .ir-news-{kind}")
    if kind == "header" and not re.search(r'\bid=["\']ir-news-menu["\']', value):
        raise ValueError("Homepage's drawer id ir-news-menu must be inside the header markers")
    return value

def url_path(text):
    u = urlsplit(text or "")
    return u.path if u.hostname in (None,"ionicride.com","www.ionicride.com") else ""

def labelled_nav(header, *, mode):
    doc = Markup(header)
    navs = doc.tagged("nav")
    if mode=="tool":
        for n in navs:
            if "ir-tool-section-nav" in (n[1].get("class") or "").split():
                return doc.text(n)
        return ""
    if mode in {"shop","tool-shop"}:
        return ('<nav class="ir-news-local-nav" aria-label="Shopping section">'
                '<a href="/shopping/">Shopping guides</a>'
                '<a href="/shopping/how-we-choose/">How we choose</a></nav>')
    # Imported static site sections may have nav in the old masthead.
    # Retain all unique contextual anchors, excluding links that are in the common masthead.
    anchors = []
    seen = set()
    source = "<div>"+''.join(doc.text(x) for x in navs)+"</div>" if navs else header
    scoped = Markup(source)
    for n in scoped.tagged("a"):
        href = n[1].get("href","")
        if not href or url_path(href) in ROOT_LINKS or href in seen:
            continue
        # Do not propagate legacy scripts, inline handlers, or custom JS controls.
        label = html.unescape(re.sub("<[^>]+>"," ",scoped.inner(n))).strip()
        if not label or ":" in href.split("/",1)[0] or href.startswith("//"):
            if not href.startswith("https://ionicride.com/") or not label:
                continue
        current = ' aria-current="page"' if n[1].get("aria-current")=="page" else ""
        anchors.append(f'<a href="{html.escape(href,quote=True)}"{current}>{html.escape(label)}</a>')
        seen.add(href)
    return '<nav class="ir-news-local-nav" aria-label="Section navigation">'+''.join(anchors)+'</nav>' if anchors else ""

def footer_note(old_footer, *, mode):
    if mode in {"tool","tool-shop"}:
        # These pages already keep portal-specific notes outside the old footer.
        return ""
    d = Markup(old_footer)
    ps = []
    for p in d.tagged("p"):
        text = " ".join(html.unescape(re.sub("<[^>]+>"," ",d.inner(p))).split())
        if text:
            ps.append(text)
    if not ps and mode=="shop":
        text = " ".join(html.unescape(re.sub("<[^>]+>"," ",old_footer)).split())
        if text:
            ps.append(text)
    if not ps:
        return ""
    return '<aside class="ir-news-local-note" aria-label="Site information">' + ''.join(
        f"<p>{html.escape(s)}</p>" for s in ps
    ) + "</aside>"

def old_shape(doc, mode):
    heads = doc.tagged("header",parent="body")
    foots = doc.tagged("footer",parent="body")
    mains = doc.tagged("main",parent="body")
    if len(heads)!=1 or len(foots)!=1 or len(mains)!=1:
        raise ValueError(f"Expected one direct body header, main and footer; found {len(heads)}/{len(mains)}/{len(foots)}")
    h,m,f = heads[0],mains[0],foots[0]
    if not h[6]<=m[2]<m[6]<=f[2]:
        raise ValueError("Masthead, main and footer are not in expected order")
    classes = set((h[1].get("class") or "").split())
    if mode in {"tool","tool-shop"} and "ir-tool-header" not in classes:
        raise ValueError("Tool does not have the modern ir-tool-header")
    if mode=="shop" and (classes not in (set(),{"top"}) or not re.search(r'aria-label=["\'](?:Main navigation|Shopping)["\']',doc.text(h))):
        raise ValueError("Shopping header does not match the approved static formats")
    return h,m,f

def patch(orig, mode, new_header, new_footer):
    doc = Markup(orig)
    if any("/wp-content/" in (s[1].get("src") or "") for s in doc.tagged("script")) or any(
        n[1].get("id") in ("masthead","wrapper") for n in doc.tagged("div")
    ):
        raise ValueError("Legacy WordPress shell detected")
    header_bounds = marked(orig,"header")
    footer_bounds = marked(orig,"footer")
    edits = []
    if bool(header_bounds)!=bool(footer_bounds):
        raise ValueError("Only one previous newsroom fragment was found")
    if header_bounds:
        edits += [(slice(*header_bounds),new_header),(slice(*footer_bounds),new_footer)]
    else:
        h,m,f = old_shape(doc,mode)
        extra_nav=labelled_nav(doc.text(h),mode=mode)
        extra_note=footer_note(doc.text(f),mode=mode)
        edits += [
            (slice(h[2],h[6]),new_header+("\n"+extra_nav if extra_nav else "")),
            (slice(f[2],f[6]),(extra_note+"\n" if extra_note else "")+new_footer),
        ]
        if not m[1].get("id"):
            edits.append((slice(m[3]-1,m[3]-1),' id="main"'))
        elif m[1]["id"]!="main":
            edits.append((slice(m[3],m[3]),'<span id="main" tabindex="-1"></span>'))
    def is_skip(markup,node):
        label = re.sub(r"<[^>]+>", " ", markup.inner(node)).strip()
        return node[1].get("href")=="#main" and bool(re.match(r"skip\b",label,re.I))

    header_markup = Markup(new_header)
    embedded_skip = any(is_skip(header_markup,a) for a in header_markup.tagged("a"))
    skip_html = '<a class="ir-news-skip" href="#main">Skip to content</a>'
    old_skips = [a for a in doc.tagged("a",parent="body") if is_skip(doc,a)
                 and not (header_bounds and header_bounds[0]<=a[2]<header_bounds[1])]
    for idx,a in enumerate(old_skips):
        if not embedded_skip and idx==0:
            if doc.text(a)!=skip_html:
                edits.append((slice(a[2],a[6]),skip_html))
        else:
            edits.append((slice(a[2],a[6]),""))
    if not embedded_skip and not old_skips:
        edits[0] = (edits[0][0],skip_html+"\n"+edits[0][1])
    for wanted,tag,attr,markup in (
        (CSS,"link","href",f'<link rel="stylesheet" href="{CSS}">\n'),
        (JS,"script","src",f'<script src="{JS}" defer></script>\n'),
    ):
        head = doc.tagged("head")
        if len(head)!=1:
            raise ValueError("Expected one document head")
        found = [node for node in doc.tagged(tag) if url_path(node[1].get(attr))==wanted]
        if len(found)>1:
            raise ValueError(f"Duplicate newsroom asset: {wanted}")
        if not found:
            pos=head[0][5]
            edits.append((slice(pos,pos),markup))
    for s,v in sorted(edits,key=lambda e:e[0].start,reverse=True):
        orig=orig[:s.start]+v+orig[s.stop:]
    d = Markup(orig)
    for id_ in ("main","ir-news-menu"):
        if sum(n[1].get("id")==id_ for n in d.nodes)!=1:
            raise ValueError(f"Expected one #{id_} after update")
    return orig

def candidates(root):
    result = {}
    for prefix in TOOLS:
        for p in sorted((root/prefix).rglob("index.html")):
            result[p]="tool"
    for prefix in NEW_HUBS:
        for p in sorted((root/prefix).rglob("index.html")):
            result[p]="new-hub"
    manifest = json.loads((root/"scripts/shopping-published-manifest.json").read_text())
    for p in ("shopping/index.html","shopping/how-we-choose/index.html"):
        result[root/p]="shop"
    result[root/"shopping/appliance-electricity-calculator/index.html"]="tool-shop"
    for row in manifest["guides"]:
        url=row["url"]
        if not re.fullmatch(r"/shopping/[a-z0-9-]+/[a-z0-9-]+/",url):
            raise ValueError(f"Invalid published shopping guide path: {url}")
        result[root/url.lstrip("/")/"index.html"]="shop"
    return result

def run(root,check):
    homepage=(root/"index.html").read_text()
    h=fragment(homepage,"header")
    f=fragment(homepage,"footer")
    all_pages=candidates(root)
    changes=[]
    skip=[]
    for p,mode in all_pages.items():
        try:
            old=p.read_text()
            if 'data-ir-tools-layout="v1"' in old:
                continue
            new=patch(old,mode,h,f)
            if new!=old:
                changes.append((p,new))
        except (ValueError,OSError) as exc:
            skip.append((p.relative_to(root),mode,str(exc)))
    for p,mode,reason in skip:
        print(f"Skipped {p}: {reason}",file=sys.stderr)
    # Fail closed for any existing known modern URL instead of doing a partial
    # patch. A just-imported hub can have a legacy child; leave only that child alone.
    if any(mode!="new-hub" for _,mode,_ in skip):
        raise ValueError("Check the skipped tool or shopping pages before applying.")
    if not check:
        for p,new in changes:
            p.write_text(new)
    print(f"Newsroom chrome: {len(all_pages)-len(skip)} checked; {len(changes)} {'out-of-date' if check else 'updated'}; {len(skip)} unsafe candidate(s) left unchanged.")
    print("Excluded legacy/standalone hubs: "+", ".join("/"+p+"/" for p in LEGACY_HUBS))
    return bool(check and changes)

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root",type=Path,default=ROOT,help="IonicRide checkout")
    ap.add_argument("--check",action="store_true",help="Report stale output without writing")
    a=ap.parse_args()
    try:
        raise SystemExit(run(a.root,a.check))
    except (OSError,ValueError) as e:
        raise SystemExit(f"Newsroom chrome: {e}") from e
