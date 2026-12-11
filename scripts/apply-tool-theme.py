#!/usr/bin/env python3
"""Apply the shared IonicRide tool layout while retaining existing tool markup and scripts."""

import argparse
import importlib.util
from html import escape
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('newsroom_chrome', Path(__file__).with_name('apply-newsroom-chrome.py'))
newsroom = importlib.util.module_from_spec(spec)
spec.loader.exec_module(newsroom)

# Each family has a visual, primary related routes, and an editorial guide.
FAMILIES = {
    'weather': ('sunny', ('/air-quality/', '/marine/', '/things-to-do/this-weekend-uae-11-13-december-2026/')),
    'air-quality': ('air', ('/weather/', '/air-quality/dubai/', '/air-quality/abu-dhabi/', '/shopping/home/best-air-purifiers-uae/')),
    'marine': ('tides', ('/weather/', '/air-quality/', '/things-to-do/')),
    'cost-of-living': ('rent', ('/cost-of-living/monthly-budget-calculator/', '/cost-of-living/rent-comparison/', '/grocery-saver/',
        '/money/schools-in-ajman-curriculum-fees-admission/', '/things-to-do/global-village-family-cost-season-31/')),
    'grocery-saver': ('grocery', ('/cost-of-living/grocery-calculator/', '/cost-of-living/monthly-budget-calculator/',
        '/shopping/home/best-refrigerators-uae/', '/things-to-do/global-village-family-cost-season-31/')),
    'currency': ('currency', ('/currency/', '/currency/remittance-calculator/', '/currency/exchange-rate-history/',
        '/money/schools-in-ajman-curriculum-fees-admission/')),
    'gold': ('gold', ('/gold/', '/silver/', '/currency/', '/cost-of-living/monthly-budget-calculator/')),
    'silver': ('silver', ('/silver/', '/gold/', '/currency/', '/finance/')),
    'prayer': ('prayer', ('/prayer/', '/prayer/qibla-direction/', '/prayer/islamic-calendar-2027/', '/prayer/ramadan-2027/')),
    'parking': ('parking', ('/parking/dubai/', '/parking/sms-generator/', '/parking/fines/', '/transport/salik-calculator/',
        '/getting-around/new-uae-traffic-rules-january-2027/')),
    'transport': ('metro', ('/transport/used-car-value-calculator/', '/transport/nol-fare-calculator/', '/parking/',
        '/getting-around/new-uae-traffic-rules-january-2027/', '/shopping/car/best-dash-cams-uae/')),
    'finance': ('finance', ('/finance/emi-calculator/', '/finance/personal-loan/', '/finance/car-loan/',
        '/cost-of-living/monthly-budget-calculator/', '/money/schools-in-ajman-curriculum-fees-admission/')),
    'salary': ('salary', ('/salary/gratuity-calculator/', '/salary/overtime-calculator/', '/salary/annual-leave/',
        '/salary/labour-law/', '/everyday-uae/renew-cancel-dubai-residence-visa-whatsapp-salama/')),
    'utilities': ('utilities', ('/utilities/dewa-bill-calculator/', '/utilities/appliance-calculator/',
        '/shopping/appliance-electricity-calculator/', '/shopping/home/best-air-purifiers-uae/',
        '/shopping/home/best-washing-machines-uae/')),
    'ride-finder': ('scooter', ('/uae-laws/e-scooter-laws-dubai-2026-legal-status-rta-rules-explained/',
        '/uae-laws/e-scooter-license-dubai-how-to-apply-cost-requirements-2026/',
        '/reviews/best-electric-scooter-dubai-2026/', '/reviews/best-folding-e-bikes-uae/')),
    'tools': ('finance', ('/weather/', '/grocery-saver/', '/transport/used-car-value-calculator/', '/prayer/', '/parking/')),
}
PAGE_ART = {
    '/prayer/qibla-direction/': 'qibla',
    '/transport/used-car-value-calculator/': 'car',
    '/transport/salik-calculator/': 'tolls',
    '/transport/darb-calculator/': 'tolls',
    '/transport/dubai-ev-charging-stations/': 'ev',
    '/utilities/ev-charging-calculator/': 'ev',
}
TITLES = {
    '/weather/':'UAE weather', '/air-quality/':'UAE air quality', '/marine/':'Marine weather and tides',
    '/gold/':'UAE gold prices', '/silver/':'UAE silver prices', '/currency/':'Currency converter',
    '/transport/used-car-value-calculator/':'Used car valuation',
    '/prayer/':'UAE prayer times', '/prayer/qibla-direction/':'Qibla compass',
    '/finance/':'Finance calculators', '/parking/':'UAE parking', '/parking/dubai/':'Dubai parking guide',
    '/salary/labour-law/':'UAE labour law guide',
    '/getting-around/new-uae-traffic-rules-january-2027/':'New UAE traffic rules from January 2027',
    '/things-to-do/this-weekend-uae-11-13-december-2026/':'Things to do in the UAE this weekend',
    '/things-to-do/global-village-family-cost-season-31/':'Global Village Dubai tickets and family costs',
    '/money/schools-in-ajman-curriculum-fees-admission/':'Private schools in Ajman',
    '/everyday-uae/renew-cancel-dubai-residence-visa-whatsapp-salama/':'Renew or cancel a Dubai residence visa',
    '/uae-laws/e-scooter-laws-dubai-2026-legal-status-rta-rules-explained/':'Dubai e-scooter riding rules',
    '/uae-laws/e-scooter-license-dubai-how-to-apply-cost-requirements-2026/':'Dubai e-scooter permits',
}
CSS = '/assets/tool-page-theme.v1.css'
JS = '/assets/tool-page-theme.v1.js'
RELATED = re.compile(r'<!-- ir-tool-related:start -->.*?<!-- ir-tool-related:end -->', re.S)

def title(url):
    return TITLES.get(url) or url.strip('/').rsplit('/', 1)[-1].replace('-', ' ').capitalize().replace(' uae', ' UAE').replace(' dubai', ' Dubai').replace('dewa', 'DEWA').replace('nol', 'Nol')

def related(url, links):
    anchors = ''.join(f'<li><a href="{item}">{escape(title(item))}</a></li>' for item in links if item != url)
    return ('\n<!-- ir-tool-related:start -->'
        '<section class="ir-tools-related" aria-labelledby="ir-tools-related-title">'
        '<div class="ir-tools-related-head"><h2 id="ir-tools-related-title">Related guides &amp; tools</h2>'
        '<a href="/tools/">All UAE tools</a></div>'
        f'<ul>{anchors}</ul></section><!-- ir-tool-related:end -->\n')

def replace_header(content, template):
    bounds = newsroom.marked(content, 'header')
    if bounds is None:
        heads = newsroom.Markup(content).tagged('header', parent='body')
        if len(heads) != 1:
            raise ValueError('Expected one existing masthead')
        bounds = heads[0][2], heads[0][6]
    return content[:bounds[0]] + template + content[bounds[1]:]

def prioritize_grocery(content):
    # Search and comparison controls precede the filter shortcuts.
    # Both sections keep the same IDs and event handlers.
    markup = newsroom.Markup(content)
    sections = markup.tagged('section')
    stores = next(node for node in sections if 'gs-stores' in node[1].get('class', '').split())
    offers = next(node for node in sections if node[1].get('id') == 'offers')
    if stores[2] > offers[2]:
        return content
    return (content[:stores[2]] + content[stores[6]:offers[6]]
            + '\n' + markup.text(stores) + content[offers[6]:])

def design(content, url, family, template):
    icon, links = FAMILIES[family]
    icon = PAGE_ART.get(url, icon)
    content = replace_header(content, template)
    content = RELATED.sub('', content)
    content = re.sub(r'<img class="ir-tools-art"[^>]*>\n?', '', content)
    content = content.replace(' data-ir-tools-layout="v1"', '')
    content = re.sub(r'(<body\b[^>]*)(>)', r'\1 data-ir-tools-layout="v1"\2', content, count=1)
    if CSS not in content:
        content = content.replace('</head>', f'<link rel="stylesheet" href="{CSS}"><script src="{JS}" defer></script></head>', 1)
    if family == 'grocery-saver':
        content = prioritize_grocery(content)
    mains = newsroom.Markup(content).tagged('main')
    if len(mains) != 1:
        raise ValueError('Expected one main element')
    main = mains[0]
    if not main[1].get('id'):
        raise ValueError('Expected main landmark ID')
    content = content.replace('href="#main">Skip to content</a>', f'href="#{main[1]["id"]}">Skip to content</a>')
    main = newsroom.Markup(content).tagged('main')[0]
    art = f'<img class="ir-tools-art" src="/assets/tool-art/{icon}.svg" width="52" height="52" alt="" aria-hidden="true">\n'
    h1 = re.search(r'<h1\b', content[main[3]:main[5]])
    art_pos = main[3] + h1.start() if h1 else main[3]
    return content[:art_pos] + art + content[art_pos:main[5]].rstrip() + related(url, links) + content[main[5]:]

def run(check):
    template = (ROOT/'scripts/tool-page-header.html').read_text().strip()
    pages = {p: family for family in FAMILIES for p in (ROOT/family).rglob('index.html')}
    pages[ROOT/'shopping/appliance-electricity-calculator/index.html'] = 'utilities'
    changed = 0
    for file, family in sorted(pages.items()):
        url = '/' + file.parent.relative_to(ROOT).as_posix() + '/'
        original = file.read_text()
        try:
            output = design(original, url, family, template)
        except (ValueError, StopIteration) as exc:
            raise SystemExit(f'{url}: could not apply tool layout ({exc})') from exc
        if original != output:
            changed += 1
            if not check:
                file.write_text(output)
    print(f'{len(pages)} tool pages, {changed} {"requiring regeneration" if check else "updated"}')
    return 1 if check and changed else 0

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    raise SystemExit(run(parser.parse_args().check))
