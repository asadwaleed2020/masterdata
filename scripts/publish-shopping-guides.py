#!/usr/bin/env python3
"""Historical initial-import tool (49 original guides). Never rerun against a live shopping directory.
Use the current guide manifest and targeted edits for additions or changes.
"""
from pathlib import Path
from html import escape
from html.parser import HTMLParser
from urllib.parse import urlparse
from collections import defaultdict
from PIL import Image
import argparse
import io
import json
import re
import zipfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://ionicride.com'
DATE = '2026-12-05'
CATEGORIES = {'kitchen': 'Kitchen', 'home': 'Home & living', 'car': 'Car essentials', 'outdoor': 'Outdoor', 'personal-care': 'Personal care', 'travel': 'Travel'}
CALCULATOR = '/shopping/appliance-electricity-calculator/'

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = self.description = self.image = ''
        self.title = ''
        self.in_title = False
        self.ignore = 0
        self.text = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical = a.get('href', '')
        if tag == 'meta' and a.get('name') == 'description': self.description = a.get('content', '')
        if tag == 'img' and not self.image: self.image = a.get('src', '')
        if tag == 'title': self.in_title = True
        if tag in ('style', 'script'): self.ignore += 1

    def handle_endtag(self, tag):
        if tag == 'title': self.in_title = False
        if tag in ('style', 'script'): self.ignore = max(0, self.ignore - 1)

    def handle_data(self, data):
        if self.in_title: self.title += data
        if not self.ignore: self.text.append(data)

def write(path, content):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(content, bytes): p.write_bytes(content)
    else: p.write_text(content)

def schema(value):
    return '<script type="application/ld+json">' + json.dumps(value, ensure_ascii=False).replace('</', '<\\/') + '</script>'

def shell(title, description, path, body, scripts=''):
    canonical = ORIGIN + path
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index,follow"><title>{escape(title)} | IonicRide</title><meta name="description" content="{escape(description, quote=True)}"><link rel="canonical" href="{canonical}"><meta property="og:type" content="website"><meta property="og:title" content="{escape(title, quote=True)}"><meta property="og:description" content="{escape(description, quote=True)}"><meta property="og:url" content="{canonical}"><meta name="theme-color" content="#e8533f"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,600;9..144,700&display=swap" rel="stylesheet"><link rel="stylesheet" href="/shopping/assets/guides.css"></head><body><a class="skip" href="#main">Skip to content</a><header><div class="wrap top"><a class="brand" href="/">IonicRide<span>.</span></a><nav aria-label="Main navigation"><a href="/shopping/">Shopping UAE</a><a href="/tools/">UAE tools</a><a href="/shopping/how-we-choose/">How we choose</a></nav></div></header><main id="main" class="wrap">{body}</main><footer><div class="wrap"><a class="brand" href="/">IonicRide<span>.</span></a><p>Independent UAE guides. We may earn a commission from qualifying purchases through retailer links, at no additional cost to you.</p><nav aria-label="Footer links"><a href="/affiliate-disclosure/">Affiliate disclosure</a><a href="/editorial-policy/">Editorial policy</a><a href="/contact-us/">Contact</a><a href="/privacy-policy/">Privacy</a></nav></div></footer>{scripts}</body></html>'''

CSS = '''
:root{--ink:#25211e;--muted:#625c55;--accent:#e8533f;--paper:#fbf8f5;--line:#e7e1da}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.65 'DM Sans',system-ui,sans-serif}a{color:#b63829;text-underline-offset:3px}a:hover{color:#8f251a}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #175d85;outline-offset:4px}.wrap{max-width:1200px;margin:auto;padding:0 24px}header{background:#fff;border-bottom:1px solid var(--line)}.top{display:flex;justify-content:space-between;align-items:center;gap:24px;min-height:84px}.brand,h1,h2,h3{font-family:Fraunces,Georgia,serif}.brand{font-size:29px;text-decoration:none;font-weight:700;color:var(--ink)}.brand span{color:var(--accent)}nav{display:flex;gap:22px;flex-wrap:wrap}nav a{color:var(--ink);font-size:15px}h1{font-size:clamp(2.2rem,5.2vw,4.3rem);line-height:1.09;letter-spacing:-.03em;margin:.3em 0}h2{font-size:clamp(1.7rem,3vw,2.3rem);line-height:1.2}h3{font-size:1.3rem;line-height:1.3}.hero{max-width:850px;padding:60px 0 25px}.hero p{color:var(--muted);font-size:19px}.eyebrow{text-transform:uppercase;letter-spacing:.13em;font-size:12px;font-weight:700;color:#9c3325}.disclosure{padding:18px 22px;background:#fff;border:1px solid var(--line);border-radius:14px;font-size:14px;color:var(--muted)}.filters{display:flex;flex-wrap:wrap;align-items:center;gap:16px;padding:26px 0}.filters label{font-weight:700}.filters input{font:inherit;flex:1;min-width:180px;padding:12px 16px;border:1px solid #a79c90;border-radius:9px;background:#fff}.categories{padding:0 0 24px;gap:10px}.categories a{padding:7px 14px;background:#fff;border:1px solid var(--line);border-radius:24px;text-decoration:none;font-size:14px}section.collection{padding:8px 0 40px;border-top:1px solid var(--line)}.count{font:14px 'DM Sans',sans-serif;color:var(--muted);margin-left:10px}.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}.card{overflow:hidden;background:#fff;border:1px solid var(--line);border-radius:15px}.card a{display:block;color:inherit;text-decoration:none;height:100%}.card a:hover h3{color:#b63829}.card img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover}.card .copy{padding:20px}.card h3{margin:4px 0 10px}.card p{font-size:14px;color:var(--muted);margin:0 0 15px}.card .read{font-weight:700;color:#b63829;font-size:14px}.method{max-width:820px;margin:50px auto 70px}.method h1{font-size:clamp(2.1rem,5vw,3.3rem)}.method h2{margin-top:38px}.tool{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin:24px 0}.tool label{display:block;font-weight:600;font-size:15px}.tool input{display:block;width:100%;padding:12px;font:inherit;border:1px solid #9e948a;border-radius:8px;background:#fff}.results{background:#193f35;color:#fff;border-radius:16px;padding:26px}.results strong{display:block;font-size:32px}.results p{margin:4px 0 16px}.muted{color:var(--muted);font-size:14px}footer{margin-top:25px;padding:38px 0;background:#fff;border-top:1px solid var(--line)}footer p{max-width:740px;font-size:14px;color:var(--muted)}.skip{position:absolute;left:-9999px}.skip:focus{position:fixed;top:10px;left:10px;padding:10px;background:#fff;z-index:10}[hidden]{display:none!important}@media(max-width:900px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.wrap{padding:0 18px}.top{align-items:flex-start;flex-direction:column;gap:10px;padding-top:14px;padding-bottom:14px}.top nav{gap:14px}.hero{padding-top:34px}.cards{grid-template-columns:1fr}.tool{grid-template-columns:1fr}.filters{align-items:stretch;flex-direction:column}.card img{aspect-ratio:16/9}nav a{font-size:14px}}
'''

def main(source_zip, images_dir, *, legacy_bootstrap=False):
    # Reject before touching any cover, article, CSS, sitemap, homepage or search index.
    if not legacy_bootstrap:
        raise SystemExit("Historical shopping importer disabled by default. Use targeted updates; --legacy-bootstrap is only for an empty staging tree.")
    if (ROOT / "shopping-sitemap.xml").exists() or any((ROOT / "shopping").glob("**/index.html")):
        raise SystemExit("Refusing to overwrite an existing shopping inventory. Preserve live guides, layout and sitemap.")
    assets = {}
    packages = sorted(images_dir.glob('*.zip'), key=lambda p: (p.name == 'IonicRide-19-Illustrated-Posts.zip', p.name))
    for package in packages:
        with zipfile.ZipFile(package) as z:
            for n in z.namelist():
                if n.endswith('/cover.webp'):
                    assets[Path(n).parent.name] = z.read(n)
    guides = []
    with zipfile.ZipFile(source_zip) as z:
        assert z.testzip() is None
        for name in sorted(z.namelist()):
            if not name.endswith('.html'): continue
            html = z.read(name).decode('utf-8')
            p = Page(); p.feed(html)
            route = urlparse(p.canonical).path
            assert p.canonical.startswith(ORIGIN + '/shopping/') and route.endswith('/')
            topic = Path(p.image).parent.name
            image = assets[topic]
            image_url = f'/shopping/assets/{topic}/cover.webp'
            width, height = Image.open(io.BytesIO(image)).size
            write(image_url.lstrip('/'), image)
            html = re.sub(r'<!-- DRAFT:.*?-->', '', html, flags=re.S)
            html = re.sub(r'<meta name="robots" content="[^"]+">', '<meta name="robots" content="index,follow">', html, count=1)
            html = html.replace(p.image, image_url)
            def image_dimensions(m):
                tag = re.sub(r'\s+(width|height)="[^"]*"', '', m.group(0))
                return tag[:-1] + f' width="{width}" height="{height}">'
            html = re.sub(r'<img\b[^>]*>', image_dimensions, html)
            html = re.sub(r'"date(Published|Modified)"\s*:\s*"[^"]+"', lambda m: f'"date{m.group(1)}": "{DATE}"', html)
            html = re.sub(r'<a href="https://ionicride\.com/utilities/(?:appliance-calculator|ac-cost-calculator|dewa-bill-calculator)/">[^<]*</a>', f'<a href="{CALCULATOR}">Appliance electricity cost calculator</a>', html)
            write(route.lstrip('/') + 'index.html', html)
            q = Page(); q.feed(html)
            guides.append({'url': route, 'title': q.title.split(' | IonicRide')[0], 'description': q.description, 'text': re.sub(r'\s+', ' ', ' '.join(q.text)).strip()[:14000], 'image': image_url, 'topic': topic, 'category': route.split('/')[2]})
    assert len(guides) == 49 and len({g['url'] for g in guides}) == 49
    write('shopping/assets/guides.css', CSS)

    by_category = defaultdict(list)
    for g in guides: by_category[g['category']].append(g)
    categories = ''.join(f'<a href="#{key}">{label} ({len(by_category[key])})</a>' for key, label in CATEGORIES.items())
    sections = ''
    for key, label in CATEGORIES.items():
        cards = ''
        for g in sorted(by_category[key], key=lambda g: g['title']):
            cards += f'''<article class="card" data-search="{escape(g['title'].lower(), quote=True)}"><a href="{g['url']}"><img src="{g['image']}" alt="" width="1200" height="750" loading="lazy" decoding="async"><div class="copy"><span class="eyebrow">{label}</span><h3>{escape(g['title'])}</h3><p>{escape(g['description'])}</p><span class="read">Explore the guide →</span></div></a></article>'''
        sections += f'<section class="collection" id="{key}"><h2>{label}<span class="count">{len(by_category[key])} guides</span></h2><div class="cards">{cards}</div></section>'
    hub_body = f'''<div class="hero"><span class="eyebrow">Shopping UAE · 49 independent guides</span><h1>Find the right fit for your everyday.</h1><p>Clear comparisons for UAE homes, kitchens, cars and travels. Match the model to your space, budget and needs, then check the retailer's current price.</p></div><div class="disclosure"><strong>Affiliate disclosure:</strong> We may earn a commission from qualifying purchases through retailer links. Our guides compare published specifications; AI cover illustrations are labelled in each article. <a href="/shopping/how-we-choose/">How we choose products</a>.</div><div class="filters"><label for="guide-search">Find a guide</label><input id="guide-search" type="search" placeholder="Try air fryers, perfumes or dash cams" autocomplete="off"><span id="guide-count" class="muted" aria-live="polite">49 guides</span></div><nav class="categories" id="categories" aria-label="Shopping categories">{categories}</nav><div id="guides">{sections}</div><p id="no-results" hidden>No matching guides. Try another product name.</p>'''
    hub_schema = schema({'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'Shopping UAE: 49 Buying Guides', 'url': ORIGIN + '/shopping/', 'mainEntity': {'@type': 'ItemList', 'numberOfItems': 49, 'itemListElement': [{'@type': 'ListItem', 'position': i, 'url': ORIGIN + g['url'], 'name': g['title']} for i, g in enumerate(guides, 1)]}})
    filter_js = '''<script>document.getElementById('guide-search').addEventListener('input',function(){const q=this.value.trim().toLowerCase();let count=0;document.querySelectorAll('.card').forEach(card=>{card.hidden=!card.dataset.search.includes(q);if(!card.hidden)count++;});document.querySelectorAll('.collection').forEach(s=>{s.hidden=!Array.from(s.querySelectorAll('.card')).some(c=>!c.hidden);});document.getElementById('guide-count').textContent=count+' guide'+(count===1?'':'s');document.getElementById('no-results').hidden=count!==0;});</script>'''
    write('shopping/index.html', shell('Shopping UAE: Kitchen, Home, Car & Travel Buying Guides', 'Explore 49 research-based UAE shopping guides, with model comparisons, local buying checks and links to current retailer prices.', '/shopping/', hub_body, hub_schema + filter_js))

    method = '''<article class="method"><span class="eyebrow">Editorial standards</span><h1>How we choose products</h1><p>Our buying guides help UAE readers compare published specifications, practical trade-offs and the checks to make before buying.</p><h2>Research and model matching</h2><p>We use manufacturer specifications, manuals, official information and relevant UAE retailer listings. We check exact model names and regional variants, and identify conflicts or missing information in the guide. Research dates appear in each article.</p><h2>What matters in the UAE</h2><p>We compare capacity, dimensions, running requirements and suitability for the intended task. Depending on the product, this includes voltage, plug, installation, heat limits, seller warranty and local support. Readers should confirm the exact product and seller terms before ordering.</p><h2>Experience and illustrations</h2><p>These guides are research-based. Any first-hand testing is identified when it has actually taken place. AI-generated cover illustrations are labelled; they provide editorial context and do not represent photographs of the listed products.</p><h2>Retailer links and prices</h2><p>Retailer links let readers check current prices, stock, delivery and seller terms. Prices and availability can change. Some links are affiliate links: we may earn a commission from qualifying purchases at no additional cost to you. Commission rates do not determine our recommendations. <a href="/affiliate-disclosure/">Read the full affiliate disclosure</a>.</p><h2>Corrections</h2><p>Report an incorrect specification, product variant or link through our <a href="/contact-us/">contact page</a>. We review reported errors and update the relevant guide.</p><p><a href="/shopping/">Explore all 49 shopping guides →</a></p></article>'''
    write('shopping/how-we-choose/index.html', shell('How We Choose Products', 'How IonicRide researches UAE product comparisons, checks model variants, labels illustrations and handles affiliate links.', '/shopping/how-we-choose/', method))

    tool = '''<article class="method"><span class="eyebrow">Shopping UAE · running costs</span><h1>Appliance electricity cost calculator</h1><p>Estimate the electricity used by an air fryer, air purifier, dehumidifier or another appliance. Enter the power consumption and unit rate relevant to your own use.</p><div class="tool"><label for="watts">Average power while running (watts)<input id="watts" type="number" min="0" max="100000" step="any" value="1000" inputmode="decimal"></label><label for="hours">Hours used per day<input id="hours" type="number" min="0" max="24" step="any" value="1" inputmode="decimal"></label><label for="days">Days per month<input id="days" type="number" min="1" max="31" step="1" value="30" inputmode="numeric"></label><label for="rate">Your total electricity unit rate (AED/kWh)<input id="rate" type="number" min="0" max="100" step="any" placeholder="Enter the rate from your bill" inputmode="decimal"></label></div><div class="results" aria-live="polite"><p>Estimated monthly electricity use<strong id="energy">30.00 kWh</strong></p><p>Estimated monthly electricity cost<strong id="cost">Enter your unit rate</strong></p></div><p class="muted">Energy = watts ÷ 1,000 × hours per day × days. Cost = energy × your entered unit rate. This estimates the appliance's electricity component. It is not a utility bill forecast and excludes fixed, housing and other charges unless included in your entered rate.</p><h2>Use a realistic power figure</h2><p>Nameplate watts describe rated power. Heaters and compressors may cycle, and actual average consumption can differ. Use measured average power or a manufacturer's energy-use figure when available. For an annual energy label, divide its kWh figure by 12 for a rough monthly average.</p><h2>Compare more than the purchase price</h2><p><a href="/shopping/kitchen/best-air-fryers-uae/">Air fryers</a> · <a href="/shopping/home/best-air-purifiers-uae/">Air purifiers</a> · <a href="/shopping/home/best-dehumidifiers-uae/">Dehumidifiers</a> · <a href="/shopping/home/best-refrigerators-uae/">Refrigerators</a></p></article>'''
    calculator_js = '''<script>(function(){const ids=['watts','hours','days','rate'];function update(){let v={};let valid=true;ids.slice(0,3).forEach(id=>{let e=document.getElementById(id);v[id]=e.valueAsNumber;if(!Number.isFinite(v[id])||!e.checkValidity())valid=false;});let kwh=v.watts/1000*v.hours*v.days;document.getElementById('energy').textContent=valid?kwh.toFixed(2)+' kWh':'Check the values above';let r=document.getElementById('rate');document.getElementById('cost').textContent=!valid?'Check the values above':r.value===''?'Enter your unit rate':r.checkValidity()&&Number.isFinite(r.valueAsNumber)?'AED '+(kwh*r.valueAsNumber).toFixed(2):'Enter a valid unit rate';}ids.forEach(id=>document.getElementById(id).addEventListener('input',update));update();})();</script>'''
    write(CALCULATOR.lstrip('/') + 'index.html', shell('Appliance Electricity Cost Calculator', 'Estimate monthly appliance electricity use and cost from watts, hours of use and your own AED-per-kWh rate.', CALCULATOR, tool, calculator_js))

    home_path = ROOT / 'index.html'
    home = home_path.read_text()
    home = home.replace('<a href="/tools/">UAE tools</a><a href="/mobility/">', '<a href="/tools/">UAE tools</a><a href="/shopping/">Shopping</a><a href="/mobility/">', 1)
    featured_topics = ['air-fryers', 'coffee-machines', 'robot-vacuums', 'dash-cams']
    featured = ''.join(f'''<article class="story"><a href="{g['url']}"><img src="{g['image']}" alt="" width="640" height="400" loading="lazy" decoding="async"><div><p class="eyebrow">Shopping UAE</p><h3>{escape(g['title'])}</h3></div></a></article>''' for topic in featured_topics for g in guides if g['topic'] == topic)
    home_section = '<section class="section" id="shopping"><div class="section-head"><div><span class="eyebrow">Choose with confidence</span><h2>Shopping guides for everyday UAE life</h2><p>49 researched comparisons for your home, kitchen, car and travels.</p></div><a class="textlink" href="/shopping/">Explore all shopping guides →</a></div><div class="stories">' + featured + '</div></section>'
    if 'id="shopping"' not in home:
        home = home.replace('<section class="section" id="mobility">', home_section + '<section class="section" id="mobility">', 1)
    home = home.replace('<a href="/mobility/">Electric mobility</a>', '<a href="/shopping/">Shopping UAE</a><a href="/mobility/">Electric mobility</a>', 1)
    home_path.write_text(home)

    ns = 'http://www.sitemaps.org/schemas/sitemap/0.9'
    ET.register_namespace('', ns)
    sitemap = ET.Element(f'{{{ns}}}urlset')
    routes = ['/shopping/', '/shopping/how-we-choose/', CALCULATOR] + [g['url'] for g in guides]
    for route in routes:
        row = ET.SubElement(sitemap, f'{{{ns}}}url')
        ET.SubElement(row, f'{{{ns}}}loc').text = ORIGIN + route
        ET.SubElement(row, f'{{{ns}}}lastmod').text = DATE
    write('shopping-sitemap.xml', ET.tostring(sitemap, encoding='unicode', xml_declaration=True))
    index = ET.parse(ROOT / 'sitemap_index.xml')
    if not any(e.text == ORIGIN + '/shopping-sitemap.xml' for e in index.findall(f'.//{{{ns}}}loc')):
        entry = ET.SubElement(index.getroot(), f'{{{ns}}}sitemap')
        ET.SubElement(entry, f'{{{ns}}}loc').text = ORIGIN + '/shopping-sitemap.xml'
        ET.SubElement(entry, f'{{{ns}}}lastmod').text = DATE
    index.write(ROOT / 'sitemap_index.xml', encoding='utf-8', xml_declaration=True)

    old = json.loads((ROOT / 'search-index.json').read_text())
    new = []
    for route in routes + ['/']:
        p = Page(); p.feed((ROOT / route.lstrip('/') / 'index.html').read_text())
        new.append({'url': route, 'title': p.title, 'description': p.description, 'text': re.sub(r'\s+', ' ', ' '.join(p.text)).strip()[:14000]})
    new_urls = {r['url'] for r in new}
    write('search-index.json', json.dumps([r for r in old if r['url'] not in new_urls] + new, ensure_ascii=False, separators=(',', ':')))
    write('scripts/shopping-published-manifest.json', json.dumps({'date': DATE, 'guides': [{k: g[k] for k in ('url', 'title', 'image', 'category')} for g in guides]}, ensure_ascii=False, indent=2) + '\n')
    print(f'Prepared {len(guides)} guides, {len(guides)} cover images, shopping directory, methodology and electricity calculator.')

if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--source-zip', required=True, type=Path)
    cli.add_argument('--images-dir', required=True, type=Path)
    cli.add_argument('--legacy-bootstrap', action='store_true', help='Historical initial import; refuses any existing shopping inventory.')
    args = cli.parse_args()
    main(args.source_zip, args.images_dir, legacy_bootstrap=args.legacy_bootstrap)
