#!/usr/bin/env python3
"""Build IonicRide's shared tool stylesheet and copy the homepage chrome to tool pages.

Run from any directory. Source stylesheets stay in place for the builder, but each
tool page links to exactly one content-versioned shared stylesheet.
"""
from __future__ import annotations

import argparse
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PORTALS = ("gold", "silver", "currency", "parking", "prayer", "salary", "finance")
SECTIONS = (*PORTALS, "directory", "ride-finder", "electricity")
SECTION_LABELS = {section: f"{section.title()} section" for section in PORTALS}
SECTION_LABELS.update(parking="Parking section", currency="Currency section")
SOURCE = {s: f"{s}/assets/{s}.css" for s in PORTALS}
SOURCE.update(directory="assets/ionicride-home.css",
              **{"ride-finder": "assets/ride-finder.v1.css", "electricity": "shopping/assets/guides.css"})
PORTAL_ART = "assets/portal-images/portal-art.css"
STYLE_LINKS = {f"/{x}" for x in (*SOURCE.values(), PORTAL_ART, "assets/ionicride-home.css")}
HEADER_CLASSES = {
    "wrap": "ir-tool-wrap", "top": "ir-tool-top", "nav": "ir-tool-nav",
    "subnav": "ir-tool-subnav", "brand": "ir-tool-brand", "mark": "ir-tool-mark",
}
FOOTER_CLASSES = {
    "wrap": "ir-tool-wrap", "foot": "ir-foot", "foot-brand": "ir-foot-brand",
    "foot-bottom": "ir-foot-bottom",
}
PATTERNS = {
    name: re.compile(fr"<{name}\b[^>]*>.*?</{name}>", re.I | re.S)
    for name in ("header", "footer", "nav")
}

def styles_for(section: str, root: Path) -> str:
    file = root / SOURCE[section]
    if not file.exists():
        raise ValueError(f"Missing source style: {file}")
    suffix = ""
    if section in PORTALS:
        suffix = (root / PORTAL_ART).read_text()
    if section == "ride-finder":
        suffix = file.read_text()
        file = root / "assets/ionicride-home.css"
    return file.read_text() + "\n" + suffix

def selectors(value: str) -> list[str]:
    """Split a selector list on top-level commas, preserving :is() and quotes."""
    quote = None
    escaped = False
    depth = 0
    start = 0
    result = []
    for i, ch in enumerate(value):
        if escaped:
            escaped = False
        elif ch == "\\":
            escaped = True
        elif quote:
            if ch == quote:
                quote = None
        elif ch in ("'", '"'):
            quote = ch
        elif ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        elif ch == "," and depth == 0:
            result.append(value[start:i].strip())
            start = i + 1
    result.append(value[start:].strip())
    return result

def scope_css(css: str, section: str) -> str:
    """Scope existing portal layouts to their section; support nested @media."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    scoped = f':where([data-ir-tool="{section}"])'
    start = 0
    blocks = []
    while match := re.search(r"\{|\}", css[start:]):
        begin = start + match.start()
        prelude = css[start:begin].strip()
        if match.group() == "}":
            raise ValueError(f"Unbalanced stylesheet {section!r}")
        depth = 1
        end = begin + 1
        quote = None
        escaped = False
        while depth and end < len(css):
            ch = css[end]
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif quote:
                if ch == quote:
                    quote = None
            elif ch in ("'", '"'):
                quote = ch
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
            end += 1
        if depth or not prelude:
            raise ValueError(f"Invalid CSS in {section!r}: {prelude!r}")
        content = css[begin+1:end-1].strip()
        if prelude.startswith(("@media", "@supports")):
            content = scope_css(content, section)
        elif prelude.startswith("@"):
            raise ValueError(f"Unsupported CSS rule in {section!r}: {prelude!r}")
        else:
            parts = []
            for part in selectors(prelude):
                # :root and html match the same element carrying the scope.
                m = re.match(r"(:root|html)(?![a-zA-Z0-9_-])", part)
                if m:
                    parts.append(part[:m.end()]+scoped+part[m.end():])
                else:
                    parts.append(scoped+" "+part)
            prelude = ",".join(parts)
        blocks.append(prelude+"{"+content+"}")
        start = end
    if css[start:].strip():
        raise ValueError(f"Unexpected trailing CSS in {section!r}")
    return "\n".join(blocks)

def rename_classes(fragment: str, mapping: dict[str, str]) -> str:
    pattern = re.compile(r'\bclass="([^"]+)"')
    return pattern.sub(lambda m: 'class="'+" ".join(mapping.get(x, x) for x in m[1].split())+'"', fragment)

def get_fragment(content: str, tag: str) -> str:
    matches = PATTERNS[tag].findall(content)
    if len(matches) != 1:
        raise ValueError(f"Expected one {tag}, found {len(matches)}")
    return matches[0]

def section_nav(content: str, section: str) -> str:
    if section not in SECTION_LABELS:
        return ""
    navs = PATTERNS["nav"].findall(content)
    navigation = next((n for n in navs if 'class="ir-tool-wrap ir-tool-section-nav"' in n), None)
    if navigation:
        return navigation
    source = next((n for n in navs if re.search(r'class="(?:nav|desktop)"', n)), None)
    if source is None:
        return ""
    body = re.sub(r"^<nav\b[^>]*>|</nav>$", "", source)
    return f'<nav class="ir-tool-wrap ir-tool-section-nav" aria-label="{SECTION_LABELS[section]}">{body}</nav>'

def patch(content: str, section: str, header: str, footer: str, href: str) -> str:
    old_header = get_fragment(content, "header")
    content = content.replace(old_header, header.removesuffix("</header>")+section_nav(old_header, section)+"</header>", 1)
    old_footer = get_fragment(content, "footer")
    # Keep portal-specific methodological/legal notes adjacent to, not inside,
    # the shared footer; this preserves guidance while footer markup stays common.
    note = ""
    if section not in {"directory", "ride-finder", "electricity"} and "ir-tool-footer" not in old_footer:
        p = re.findall(r"<p\b[^>]*>(.*?)</p>", old_footer, flags=re.S)
        if p:
            note = '<div class="ir-tool-wrap ir-tool-note"><p>'+"</p><p>".join(p)+"</p></div>\n"
    content = content.replace(old_footer, note+footer, 1)
    content = re.sub(r'<link\b[^>]*\bhref="([^"]+)"[^>]*>(?:\r?\n)?', lambda m: "" if
                     m[1] in STYLE_LINKS or m[1].startswith(("https://fonts.googleapis.com", "https://fonts.gstatic.com")) else m[0],
                     content)
    content = re.sub(r'<html\b([^>]*)>',lambda m:'<html'+re.sub(r'\sdata-ir-tool="[^"]+"', "", m[1])+f' data-ir-tool="{section}">',content,count=1)
    content, linked = re.subn(r'(<link rel="stylesheet" href=")/assets/ionicride-tools\.v[0-9a-f]+\.css(">)', lambda m: m[1] + href + m[2], content, count=1)
    if not linked:
        content = re.sub(r'</head>',lambda _:f'<link rel="stylesheet" href="{href}">\n</head>',content,count=1,flags=re.I)
    skip = re.compile(r'<a\b[^>]*\bhref="#main"[^>]*>\s*Skip to (?:main )?content\s*</a>', re.I)
    existing = list(skip.finditer(content))
    for extra in reversed(existing[1:]):
        content = content[:extra.start()] + content[extra.end():]
    if not existing:
        content = re.sub(r'<body\b[^>]*>',lambda m:m[0]+'\n<a class="ir-skip" href="#main">Skip to content</a>',content,count=1,flags=re.I)
    content = re.sub(r'<main\b([^>]*)>',lambda m:m[0] if re.search(r"\bid=",m[1]) else f'<main{m[1]} id="main">',content,count=1,flags=re.I)
    return content

def pages_by_section(root: Path):
    for section in PORTALS:
        yield section, sorted((root / section).rglob("index.html"))
    yield "directory", [root / "tools/index.html"]
    yield "ride-finder", [root / "ride-finder/index.html"]
    yield "electricity", [root / "shopping/appliance-electricity-calculator/index.html"]

def build(root: Path, check: bool = False) -> list[Path]:
    chunks = [f"/* {sec} */\n"+scope_css(styles_for(sec, root),sec) for sec in SECTIONS]
    css = "/* Generated by scripts/unify-tool-chrome.py. */\n"+"\n".join(chunks)+"\n"+(root / "scripts/tool-chrome.css").read_text()
    version = hashlib.sha256(css.encode()).hexdigest()[:10]
    href = f"/assets/ionicride-tools.v{version}.css"
    home = (root / "index.html").read_text()
    hdr = rename_classes(get_fragment(home, "header"), HEADER_CLASSES).replace("<header>",'<header class="ir-tool-header">',1)
    ftr = rename_classes(get_fragment(home, "footer"), FOOTER_CLASSES).replace("<footer>",'<footer class="ir-tool-footer">',1)
    dest = root / href.lstrip("/")
    modified = []
    if not dest.exists() or dest.read_text()!=css:
        modified.append(dest)
        if not check:
            dest.write_text(css)
    for section, paths in pages_by_section(root):
        for page in paths:
            original = page.read_text()
            updated = patch(original,section,hdr,ftr,href)
            if updated != original:
                modified.append(page)
                if not check:
                    page.write_text(updated)
    return modified

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root",type=Path,default=ROOT,help="IonicRide checkout (defaults to this script's repository)")
    ap.add_argument("--check",action="store_true",help="Check that all output is up to date without writing")
    args=ap.parse_args()
    changes=build(args.root,args.check)
    print(f"Tool chrome: {len(changes)} {'out-of-date' if args.check else 'updated'} files")
    if args.check and changes:
        for f in changes:
            print(f.relative_to(args.root))
        raise SystemExit(1)
