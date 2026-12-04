#!/usr/bin/env python3
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
from collections import Counter
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1]
pages = json.loads((ROOT / 'docs/traffic-batch-pages.json').read_text())
tracked = set(subprocess.check_output(['git', 'ls-files'], cwd=ROOT, text=True).splitlines())
errors = []

class Inspect(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.ids=[]; self.links=[]; self.assets=[]; self.h1=0; self.canonical=[]; self.json_blocks=[]
        self.in_json=False; self.json_text=''; self.robots=[]
        self.feed(text)
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if attrs.get('id'): self.ids.append(attrs['id'])
        if tag=='h1': self.h1+=1
        if tag=='a' and attrs.get('href'): self.links.append(attrs['href'])
        if tag in ['img','script'] and attrs.get('src'): self.assets.append(attrs['src'])
        if tag=='link' and attrs.get('rel')=='stylesheet': self.assets.append(attrs['href'])
        if tag=='link' and attrs.get('rel')=='canonical': self.canonical.append(attrs['href'])
        if tag=='meta' and attrs.get('name')=='robots': self.robots.append(attrs.get('content',''))
        if tag=='script' and attrs.get('type')=='application/ld+json': self.in_json=True; self.json_text=''
    def handle_endtag(self,tag):
        if tag=='script' and self.in_json: self.json_blocks.append(self.json_text); self.in_json=False
    def handle_data(self,data):
        if self.in_json:self.json_text+=data

for page in pages:
    file=ROOT/page['file']; text=file.read_text(); parsed=Inspect(text)
    prefix=page['file']+': '
    if parsed.h1!=1: errors.append(prefix+'Expected exactly one H1')
    if parsed.canonical!=['https://ionicride.com'+page['path']]: errors.append(prefix+'Canonical mismatch')
    if len(parsed.ids)!=len(set(parsed.ids)):errors.append(prefix+'Duplicate IDs')
    if not parsed.json_blocks:errors.append(prefix+'Missing structured data')
    for block in parsed.json_blocks:
        try:json.loads(block)
        except Exception:errors.append(prefix+'Invalid JSON-LD')
    for url in parsed.links:
        parts=urlsplit(url)
        if not parts.path and parts.fragment and unquote(parts.fragment) not in parsed.ids:
            errors.append(prefix+'Missing anchor '+url)
        if parts.scheme or parts.netloc or not parts.path.startswith('/'):continue
        relative=unquote(parts.path).lstrip('/')
        target=relative+'index.html' if relative.endswith('/') else relative or 'index.html'
        if not (ROOT/target).is_file() and target not in tracked: errors.append(prefix+'Missing internal target '+url)
    for asset in parsed.assets:
        if asset.startswith('/') and not (ROOT/asset.lstrip('/')).is_file():errors.append(prefix+'Missing asset '+asset)
    if 'OPENWEATHER_API_KEY' in text:errors.append(prefix+'Implementation secret name leaked into product page')
    if 'noindex' in ','.join(parsed.robots):errors.append(prefix+'Production HTML unexpectedly blocked')

data=json.loads((ROOT/'assets/uae-tools/data/dubai-ev-chargers.json').read_text())
if len({r['id'] for r in data['records']})!=len(data['records']):errors.append('Duplicate EV records')
if not data['attribution'] or not data['sourceCommit'] or not data['sourceDate']:errors.append('Missing dataset provenance')
if len(pages)<6:errors.append('Expected at least six selected utility pages')
if sum(p['tool']=='all-currencies' for p in pages)!=1:errors.append('Expected one consolidated currency converter')
if errors:
    print('\n'.join(errors));raise SystemExit(1)
print(f'Validated {len(pages)} pages: canonical URLs, structured data, unique IDs, anchors, local links and assets; {len(data["records"])} attributed EV records.')
