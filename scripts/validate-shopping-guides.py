#!/usr/bin/env python3
"""Check the published shopping routes, links, images, scripts and affiliate URLs."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse, urljoin, unquote
from collections import Counter
import json
import re
import subprocess
import tempfile
import zipfile
import argparse

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://ionicride.com'

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []; self.resources = []; self.ids = set(); self.scripts = []
        self.canonical = ''; self.robots = ''; self.h1 = 0
        self.inline = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a: self.ids.add(a['id'])
        if tag == 'a' and a.get('href'): self.links.append(a['href'])
        if tag in ('img', 'script') and a.get('src'): self.resources.append(a['src'])
        if tag == 'link' and a.get('rel') == 'stylesheet': self.resources.append(a['href'])
        if tag == 'link' and a.get('rel') == 'canonical': self.canonical = a['href']
        if tag == 'meta' and a.get('name') == 'robots': self.robots = a['content']
        if tag == 'h1': self.h1 += 1
        if tag == 'script' and not a.get('src') and a.get('type', '').lower() not in ('application/ld+json', 'application/json'): self.inline = ''

    def handle_data(self, data):
        if self.inline is not None: self.inline += data

    def handle_endtag(self, tag):
        if tag == 'script' and self.inline is not None:
            self.scripts.append(self.inline); self.inline = None

def main(source_zip):
    manifest = json.loads((ROOT / 'scripts/shopping-published-manifest.json').read_text())
    guides = manifest['guides']
    assert len(guides) == len({g['url'] for g in guides}) == 49
    routes = [g['url'] for g in guides] + ['/shopping/', '/shopping/how-we-choose/', '/shopping/appliance-electricity-calculator/']
    parsed = {}
    errors = []
    tracked = set(subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', 'HEAD'], cwd=ROOT, text=True).splitlines())
    tracked.update(str(p.relative_to(ROOT)) for p in (ROOT / 'shopping').rglob('*') if p.is_file())
    def destination(path):
        name = unquote(path).lstrip('/')
        options = [name, name.rstrip('/') + '/index.html'] if name else ['index.html']
        return next((p for p in options if p in tracked), None)
    for route in routes:
        page = Page(); page.feed((ROOT / route.lstrip('/') / 'index.html').read_text()); parsed[route] = page
        if page.canonical != ORIGIN + route: errors.append(f'{route}: incorrect canonical')
        if page.robots != 'index,follow': errors.append(f'{route}: robots {page.robots}')
        if page.h1 != 1: errors.append(f'{route}: {page.h1} H1 headings')
    checks = scripts = 0
    for route, page in parsed.items():
        for ref in page.links + page.resources:
            target = urlparse(urljoin(ORIGIN + route, ref))
            if target.scheme not in ('http', 'https') or target.hostname not in ('ionicride.com', 'www.ionicride.com'): continue
            checks += 1
            dest = destination(target.path)
            if not dest: errors.append(f'{route}: missing target {ref}')
            if target.fragment and target.path in parsed and unquote(target.fragment) not in parsed[target.path].ids:
                errors.append(f'{route}: missing anchor {ref}')
        for script in page.scripts:
            with tempfile.NamedTemporaryFile(mode='w', suffix='.js') as f:
                f.write(script); f.flush()
                result = subprocess.run(['node', '--check', f.name], capture_output=True, text=True)
                scripts += 1
                if result.returncode: errors.append(f'{route}: invalid JavaScript: {result.stderr}')
    source_external = Counter()
    with zipfile.ZipFile(source_zip) as z:
        for name in z.namelist():
            if name.endswith('.html'):
                p = Page(); p.feed(z.read(name).decode('utf-8'))
                source_external.update(h for h in p.links if urlparse(h).hostname and urlparse(h).hostname not in ('ionicride.com', 'www.ionicride.com'))
    published_external = Counter(h for g in guides for h in parsed[g['url']].links if urlparse(h).hostname and urlparse(h).hostname not in ('ionicride.com', 'www.ionicride.com'))
    if source_external != published_external: errors.append('External/affiliate URLs changed during publishing')
    if len(list((ROOT / 'shopping/assets').glob('*/cover.webp'))) != 49: errors.append('Expected 49 cover images')
    for error in errors: print(error)
    print(f'Checked {len(guides)} guides and 3 supporting pages, {checks} internal link/resource references, {scripts} inline scripts and {sum(source_external.values())} preserved external links; {len(errors)} errors.')
    return bool(errors)

if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--source-zip', required=True, type=Path)
    raise SystemExit(main(cli.parse_args().source_zip))
