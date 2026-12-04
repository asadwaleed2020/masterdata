#!/usr/bin/env python3
"""Build the selected IonicRide utility pages from reviewed content and data."""
from pathlib import Path
from html import escape
import json

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://ionicride.com'
REVIEWED = '4 December 2026'
DATE = '2026-12-04'
PAGES = []
EV = json.loads((ROOT / 'assets/uae-tools/data/dubai-ev-chargers.json').read_text())

def e(value):
    return escape(str(value), quote=True)

def link(url, label, css=''):
    return f'<a href="{e(url)}"' + (f' class="{e(css)}"' if css else '') + f'>{e(label)}</a>'

def faq(items):
    return '<section class="panel section faq" id="faq"><h2>Questions before you use the tool</h2>' + ''.join(
        f'<details><summary>{e(question)}</summary><p>{answer}</p></details>' for question, answer in items) + '</section>'

def sources(items, note=''):
    return '<section class="panel section sources" id="sources"><h2>Sources and method</h2><p>Content reviewed ' + REVIEWED + '.</p>' + (f'<p>{note}</p>' if note else '') + '<ol>' + ''.join(
        f'<li>{link(url, label)}</li>' for url, label in items) + '</ol></section>'

def related(items):
    return '<section class="section"><div class="section-heading"><h2>Useful next steps</h2></div><div class="related">' + ''.join(
        f'<a href="{e(path)}"><span class="eyebrow">{e(category)}</span><h3>{e(title)}</h3><p>{e(description)}</p></a>'
        for path, category, title, description in items) + '</div></section>'

def table(headings, rows, caption=''):
    return '<div class="table-wrap"><table>' + (f'<caption>{e(caption)}</caption>' if caption else '') + '<thead><tr>' + ''.join(
        f'<th scope="col">{e(heading)}</th>' for heading in headings) + '</tr></thead><tbody>' + ''.join(
        '<tr>' + ''.join(f'<td>{cell}</td>' for cell in row) + '</tr>' for row in rows) + '</tbody></table></div>'

def page(path, title, description, heading, intro, content, *, tool, attrs='', category='Everyday UAE', jumps=None, image='parking.webp', module='tools.mjs'):
    url = ORIGIN + path
    schema = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': title,
         'description': description, 'inLanguage': 'en-AE', 'dateModified': DATE,
         'publisher': {'@type': 'Organization', 'name': 'IonicRide', 'url': ORIGIN}},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'IonicRide', 'item': ORIGIN + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'UAE tools', 'item': ORIGIN + '/tools/'},
            {'@type': 'ListItem', 'position': 3, 'name': heading, 'item': url}]}]}
    markup = json.dumps(schema, ensure_ascii=False).replace('</', '<\\/')
    nav = ''.join(link(route, label) for route, label in [('/currency/', 'Currency converter'), ('/parking/', 'UAE parking'), ('/marine/', 'Tides & marine'), ('/air-quality/dubai/', 'Dubai air quality'), ('/air-quality/abu-dhabi/', 'Abu Dhabi air quality'),
        ('/parking/dubai-marina/', 'Marina parking'), ('/parking/jbr/', 'JBR parking'), ('/transport/dubai-ev-charging-stations/', 'EV chargers')])
    jump = '<nav class="jumpnav" aria-label="On this page">' + ''.join(link('#' + target, label) for target, label in (jumps or [('tool', 'Use the tool'), ('guide', 'Buying and planning guide'), ('faq', 'Questions'), ('sources', 'Sources')])) + '</nav>'
    html = f'''<!doctype html>
<html lang="en-AE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} | IonicRide</title><meta name="description" content="{e(description)}"><link rel="canonical" href="{e(url)}">
<meta name="theme-color" content="#153a32"><meta property="og:type" content="website"><meta property="og:site_name" content="IonicRide">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(description)}"><meta property="og:url" content="{e(url)}">
<meta property="og:image" content="{ORIGIN}/assets/portal-images/{e(image)}"><meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/assets/uae-tools/tools.css"><script type="application/ld+json">{markup}</script>
</head><body data-tool="{e(tool)}" {attrs}><a class="skip" href="#main">Skip to main content</a>
<header class="masthead"><div class="wrap mast"><a class="brand" href="/">IonicRide<em>.</em><small>Everyday UAE</small></a>
<nav class="mainnav" aria-label="Main navigation">{link('/tools/', 'UAE tools')}{link('/parking/', 'Parking')}{link('/currency/', 'Currency')}{link('/shopping/', 'Shopping')}</nav><span class="desk-label">Useful, clearly sourced.</span></div>
<nav class="wrap topicnav" aria-label="Everyday tools">{nav}</nav></header>
<main class="wrap" id="main"><div class="crumb">{link('/', 'IonicRide')} / {link('/tools/', 'UAE tools')} / {e(category)}</div>
<section class="hero"><span class="eyebrow">{e(category)}</span><h1>{e(heading)}</h1><p class="intro">{e(intro)}</p>
<p class="byline">By Alex at IonicRide · Pen name · Content reviewed {REVIEWED} · {link('/editorial-policy/', 'Our editorial approach')}</p>{jump}</section>
<noscript><p class="no-script">Calculators, live data and directory filters need JavaScript. The guide, source links and published parking rules remain available below.</p></noscript>
{content}</main><footer class="footer"><div class="wrap"><nav class="footnav" aria-label="Footer">{link('/tools/', 'All UAE tools')}{link('/about-us/', 'About IonicRide')}{link('/editorial-policy/', 'Editorial policy')}{link('/privacy-policy/', 'Privacy')}{link('/contact-us/', 'Contact')}</nav>
<p>Independent UAE guides and tools. Data sources, observation dates and calculation assumptions are shown on each page.</p></div></footer>
<script type="module" src="/assets/uae-tools/{e(module)}"></script></body></html>'''
    destination = ROOT / path.strip('/') / 'index.html'
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(html + '\n')
    PAGES.append({'path': path, 'title': title, 'file': str(destination.relative_to(ROOT)), 'tool': tool})

currency_content = (ROOT / 'templates/currency-converter.html').read_text() + faq([
    ('Can I convert between any two currencies?', 'Yes, choose any two currencies listed in the current feed. You can convert USD to EUR, INR to AED or another supported pair in the same tool.'),
    ('How often do the exchange rates update?', 'The provider updates its reference rates once a day. The actual update time and next expected update are displayed in Gulf Standard Time. Rates can remain unchanged between updates.'),
    ('Is this my bank or exchange-house rate?', 'This is an indicative reference conversion. Your provider can apply its own rate, exchange margin and fees. Confirm the final amount before making a transaction.'),
    ('What happens if the feed is unavailable?', 'A recent saved feed can be used with its update time clearly displayed. Data older than 48 hours is rejected; if no usable rate is available the tool shows unavailable.')]) + sources([
    ('https://www.exchangerate-api.com/docs/free', 'ExchangeRate-API: open-access daily rates and update timestamps'),
    ('https://www.exchangerate-api.com/docs/supported-currencies', 'Supported currency codes')],
    'Rates By Exchange Rate API. Data is fetched directly from the provider for this browser-based converter. Amounts are calculated locally; the amount you enter is not sent to the feed. No API key is required.')
page('/currency/', 'Currency Converter: All Supported Currencies & Daily Rates', 'Convert between all supported world currencies with daily reference exchange rates, a searchable rate table and the provider update time in UAE time.',
    'One converter for every currency you need', 'Convert AED or any other supported currency in either direction. Choose your amount, select both currencies and check the latest available daily reference rate.', currency_content,
    tool='all-currencies', category='Currency UAE', image='currency.webp', module='currency.mjs', jumps=[('tool','Converter'),('rates','Daily rates'),('guide','How it works'),('faq','Questions'),('sources','Sources')])

AIR_CITIES = {
  'dubai': ('Dubai', '25.2048, 55.2708', 'A Dubai city-centre reference does not establish the conditions outside a particular Marina tower, school or construction site. Use the reading time and concentration values together, and check official local information before changing outdoor plans.', '/parking/dubai-marina/', 'Plan a Marina visit'),
  'abu-dhabi': ('Abu Dhabi', '24.4539, 54.3773', 'This page represents an Abu Dhabi city-centre coordinate. It does not describe the entire emirate or establish conditions in Al Ain, Al Dhafra, Yas Island or another specific location. Check the represented location before comparing it with a station-based report.', '/transport/', 'Plan a UAE journey')
}
for slug, (city, coordinates, local_note, local_link, local_title) in AIR_CITIES.items():
    other = 'abu-dhabi' if slug == 'dubai' else 'dubai'
    scale = ''.join(f'<span style="--scale:{colour}" data-aqi-band="{band}">{limits}<br>{label}</span>' for band, limits, label, colour in [('good','0–50','Good','#00a050'),('moderate','51–100','Moderate','#c7b900'),('usg','101–150','Unhealthy for sensitive groups','#ef882b'),('unhealthy','151–200','Unhealthy','#dc3835'),('very-unhealthy','201–300','Very unhealthy','#915395'),('hazardous','301–500','Hazardous','#79384b')])
    air = f'''<section class="section grid columns" id="tool"><div class="panel"><div class="section-heading"><div><span class="eyebrow">{city} city centre</span><h2>Air quality now</h2></div><button class="button secondary" type="button" id="refresh-air">Refresh reading</button></div>
<div class="aq-reading" aria-live="polite"><strong class="aq-number" id="air-value">—</strong><div><span class="aq-label" id="air-label">Unavailable</span><p class="small">US EPA AQI · 0–500</p></div></div><p id="air-reading-time" class="small">No current reading to display</p>
<div class="scale" aria-label="US EPA air-quality index categories">{scale}</div><p class="small">US EPA AQI methodology, supplied by Xweather for the stated city-centre coordinate. For official UAE station readings, use the monitoring platform linked below.</p><p class="small">{link('https://www.xweather.com/', 'Powered by Vaisala Xweather')}</p>
<p class="small status" id="air-status" role="status">Checking current data…</p><div class="empty" id="air-unavailable"><strong>No current reading available</strong><p>Check the {link('https://airquality.ncm.gov.ae/', 'UAE National Air Quality Platform')} for official monitoring information. No example value is substituted.</p></div></div>
<div class="panel"><span class="eyebrow">Particle and gas concentrations</span><h2>What is in the reading?</h2><div class="grid" style="margin-top:20px">''' + ''.join(
      f'<div class="stat"><span class="label">{label} · µg/m³</span><strong id="pollutant-{key}">—</strong></div>' for key,label in [('pm2_5','PM2.5'),('pm10','PM10'),('no2','Nitrogen dioxide'),('o3','Ozone')]) + f'''</div><p class="small">A missing value means unavailable, rather than zero. Different pollutants can drive the overall index.</p></div></section>
<section class="panel section" id="forecast"><h2>Next 24 hours</h2><p>Selected forecast times for the same {city} coordinate.</p><div class="forecast-list" id="air-forecast"></div><p class="small" id="forecast-status" role="status">Forecast loads when current data is available.</p></section>
<section class="panel section article" id="guide"><h2>How to read {city} air-quality information</h2><p>{local_note}</p>
<h3>Check the date, location and scale first</h3><p>Two air-quality pages can display different numbers because they use different scales, locations, timestamps or data sources. This page uses the US EPA AQI methodology, with six categories across 0–500. Read the category, observation time and displayed pollutant concentrations together.</p>
<h3>Understand the particle labels</h3><p>PM2.5 refers to fine inhalable particles generally 2.5 micrometres or smaller. PM10 includes inhalable particles generally 10 micrometres or smaller. Concentrations on this page are expressed in micrograms per cubic metre.</p>
<h3>Keep outdoor data and indoor decisions separate</h3><p>A city-centre outdoor model does not measure your living room. If you are assessing an indoor purifier, compare the actual room volume, particle clean-air delivery rate, replacement-filter supply and operating noise. An outdoor index cannot verify a purifier’s performance or promise a health outcome.</p>
<h3>Use official guidance for personal decisions</h3><p>Consult official local air-quality and weather information for current notices. People with health concerns should follow advice from their clinician or the relevant health authority rather than treating one displayed category as personal medical guidance.</p></section>'''
    questions = [(f'Is this a live {city} government station reading?', 'The tool displays Xweather air-quality data for the coordinate shown in Sources. Its data can combine model and nearby-station inputs. Official UAE station information is linked separately.'),
      ('Which AQI scale does this page use?', 'It uses the US EPA AQI methodology reported by Xweather, from 0 to 500. The six category labels and their ranges appear beside the current reading.'),
      ('Why does the page sometimes show unavailable?', 'The data source may be unavailable or the returned reading may be too old. The page leaves values blank rather than filling them with sample or stale measurements.'),
      ('Can the forecast tell me the exact conditions on my street?', 'No. It represents a model location. Local traffic, buildings and other conditions can differ. Use it alongside official local information.'),
      ('Does an air purifier remove every pollutant?', 'No. Different technologies address different pollutants. A particle clean-air delivery rate is not evidence that a device removes every gas or makes a room safe.')]
    air += faq(questions) + related([
      (f'/air-quality/{other}/','City comparison', f'{AIR_CITIES[other][0]} air quality','Check the same model scale for another represented city centre.'),
      ('/shopping/','Buying guides','Explore UAE shopping guides','Compare ownership costs and understand product-selection methods.'),
      (local_link,'Plan your day',local_title,'Continue with practical UAE transport and destination information.')]) + sources([
      ('https://www.xweather.com/docs/weather-api/endpoints/airquality','Xweather: current air-quality data and response fields'),
      ('https://www.xweather.com/docs/weather-api/endpoints/airquality-forecasts','Xweather: hourly air-quality forecasts'),
      ('https://www.airnow.gov/aqi/aqi-basics/','AirNow: US EPA AQI categories'),
      ('https://www.epa.gov/pm-pollution/particulate-matter-pm-basics','US EPA: particulate-matter definitions'),
      ('https://airquality.ncm.gov.ae/','UAE National Air Quality Platform')],
      f'Reference coordinate: {coordinates}. Data times use Asia/Dubai (GST, UTC+4). Current data must be within six hours; successful responses may be cached for up to one hour to match the provider’s hourly update cycle. Displayed forecasts may change. Powered by Vaisala Xweather. Missing microgram-per-cubic-metre values remain unavailable; other concentration units are not silently substituted.')
    page(f'/air-quality/{slug}/',f'{city} Air Quality: PM2.5, PM10 & Pollution Forecast',f'Check available {city} city-centre air-quality data, PM2.5, PM10 and a 24-hour forecast, with clear sources, timestamps and official monitoring links.',
      f'{city} air quality', 'Check available city-centre air-quality data, understand the US EPA AQI scale and see the source behind each reading.',
      air,tool='air-quality',attrs=f'data-city="{slug}"',category='Air quality UAE',image='utilities.svg',jumps=[('tool','Current reading'),('forecast','Forecast'),('guide','Understand the data'),('faq','Questions'),('sources','Sources')])

marina = '''<div class="notice"><strong>Quick answer</strong><p>Dubai Marina Mall lists three free hours on weekdays and four at weekends, then AED 20 per additional hour. Private destination parking and signed public bays have different rules.</p></div>
<section class="section grid columns" id="tool"><div class="panel dark"><span class="eyebrow">Dubai Marina Mall</span><h2>Estimate a standard visit</h2><form id="parking-form"><input type="hidden" id="car-park" value="marina-mall"><div class="fields"><label for="parking-day">Visit day<select id="parking-day"><option value="weekday">Monday–Friday</option><option value="weekend">Saturday–Sunday</option></select></label><label for="parking-hours">Whole hours parked<input id="parking-hours" type="number" min="1" max="24" step="1" value="5" required></label></div></form><div class="result" aria-live="polite"><span>Standard estimate before extra validation</span><strong class="total" id="parking-total">AED 40.00</strong><p class="small" id="parking-detail">3 free hours applied. Estimate for one continuous visit.</p></div><p class="small">Whole-hour examples only. Spending and cinema validation, partial-hour rounding and re-entry charges are not calculated. Overnight parking is prohibited.</p></div>
<div class="panel"><span class="eyebrow">Choose the right destination</span><h2>Before you enter</h2><ol class="numbered"><li>Decide whether you need Marina Mall, a particular tower or the JBR beachfront.</li><li>Check the operator and sign at the actual entrance.</li><li>Confirm validation at the place where you intend to spend.</li><li>Keep your plate details and payment confirmation ready.</li></ol><div class="actions">''' + link('https://www.dubaimarinamall.com/parking-terms-conditions/','Official mall parking terms','button secondary') + link('/parking/jbr/','Compare JBR parking','button secondary') + '''</div></div></section>
<section class="panel section" id="fees"><h2>Dubai Marina Mall parking at a glance</h2>''' + table(['Visit or benefit','Published arrangement'],[
    ('Monday–Friday','First 3 hours free; AED 20 per additional hour.'),('Saturday–Sunday','First 4 hours free; AED 20 per additional hour.'),
    ('Shopping validation','AED 250+ spend; take the receipt and plate number to Ground Floor Guest Services. Confirm the awarded duration.'),
    ('Cinema validation','Redeem the cinema offer at Reel Cinemas. Confirm the final validated allowance before leaving.'),
    ('Payment and exit','Salik or entrance/lift-lobby QR payment; exit within 20 minutes after payment.'),
    ('Access restrictions','Open 24 hours; overnight stays prohibited. Re-entry within 2 hours attracts charges.')], 'Operator terms checked 4 December 2026. Entrance signs and the final operator bill control.') + '''</section>
<section class="panel section article" id="guide"><h2>Choose parking for your actual Marina visit</h2><h3>For shopping or a cinema visit</h3><p>Use the mall’s official visit information to identify the entrance and level for your destination. Keep your receipt and ask how your plate was validated before walking back to the car. A receipt alone does not establish the final parking bill.</p><h3>For a tower, restaurant or appointment</h3><p>Ask the venue whether it has its own visitor entrance, customer bays or validation agreement. Do not assume a nearby public bay and a building car park share the same payment method. Confirm any clearance or access restriction before entering.</p><h3>For public street parking</h3><p>Read the complete zone code on the sign beside the bay. Check the current tariff and paid period through Parkin. A map pin does not establish the zone or price, and a private car park may not accept public-parking SMS payment.</p><h3>For a beach visit</h3><p>Check where you want to arrive on the beachfront and compare the separate JBR options. An apparently cheaper parking location can be inconvenient if it leaves you carrying beach equipment a long way. Review the pedestrian route before choosing.</p><h3>Make the estimate match the visit</h3><p>The calculator uses whole hours to make its assumptions explicit. For example, a five-hour weekday visit uses two chargeable hours after the standard allowance. It does not invent a partial-hour rounding rule or automatically stack benefits whose combined treatment needs operator confirmation.</p></section>'''
marina += faq([
 ('Is Dubai Marina Mall parking free at weekends?','The published standard allowance is four hours on Saturday and Sunday. Additional time is charged; confirm any validation before leaving.'),
 ('Can I park overnight?','The mall’s published terms prohibit overnight parking even though the car park opens 24 hours.'),
 ('Does AED 250 spending give unlimited parking?','The official terms offer spending validation but do not specify an unlimited allowance. Ask Guest Services what duration has been applied.'),
 ('Can I pay a private mall bill with Parkin SMS?','Use the payment method stated by the private operator. Public-parking SMS should not be assumed to settle a separate mall bill.')]) + related([
 ('/parking/jbr/','Nearby destination','JBR parking compared','Understand Murjan and The Beach as separate car parks.'),('/parking/sms-generator/','Public bays','Parking SMS generator','Use the zone displayed on the actual sign.'),('/transport/dubai-ev-charging-stations/','Electric vehicles','Dubai charger directory','Check connectors, access notes and source dates before travelling.')]) + sources([
 ('https://www.dubaimarinamall.com/parking-terms-conditions/','Dubai Marina Mall: parking terms'),('https://www.dubaimarinamall.com/plan-your-visit/','Dubai Marina Mall: official visitor information'),('https://www.parkin.ae/payfees-sms','Parkin: public parking tariffs and payment')],
 'The estimate uses AED 20 × whole hours beyond the standard free period. It excludes spending/cinema benefits, partial-hour rounding and exceptional fees. Operator policies can change.')
page('/parking/dubai-marina/','Dubai Marina Parking: Fees, Free Hours & Calculator','Plan Dubai Marina parking with Marina Mall weekday and weekend allowances, an indicative calculator, validation checks and links to official operator terms.',
 'Dubai Marina parking: plan the visit, then the parking','Compare destination parking with public bays, understand the mall’s free periods and estimate a standard whole-hour visit.',marina,tool='parking',category='Parking UAE',jumps=[('tool','Cost estimate'),('fees','Published fees'),('guide','Choose parking'),('faq','Questions'),('sources','Sources')])

jbr = '''<div class="notice"><strong>Two different car parks</strong><p>Murjan parking and The Beach JBR publish separate conditions. A receipt or validation for one should not be assumed to apply to the other.</p></div>
<section class="panel section" id="comparison"><h2>Murjan or The Beach?</h2>''' + table(['Question','Murjan parking','The Beach JBR'],[
 ('Base charge','AED 20 per hour, including VAT.','AED 20 per hour.'),('Standard validation','3 free hours with AED 100+ qualifying spend at a participating outlet.','First 3 hours free with AED 100+ per bill at participating outlets.'),
 ('Other benefits','Confirm the participating outlet and validation before payment.','Selected venues offer up to 4 free hours with qualifying spending. Check eligibility.'),
 ('Daily cap','AED 200 per 24 hours.','No daily cap established by the FAQ used for this guide.'),
 ('Exit grace period','15 minutes after payment.','FAQ states 15 minutes after validation.'),
 ('Overnight stays','Prohibited, although the car park is open 24/7.','Confirm directly; no overnight policy established by the sources used here.')], 'Separate operator information, checked 4 December 2026. Confirm the conditions at your entrance.') + '''</section>
<section class="section grid columns" id="tool"><div class="panel dark"><span class="eyebrow">One continuous visit</span><h2>Estimate JBR parking</h2><form id="parking-form"><div class="fields"><label class="full" for="car-park">Car park<select id="car-park"><option value="murjan">Murjan parking</option><option value="the-beach">The Beach JBR</option></select></label><label for="parking-hours">Whole hours parked<input id="parking-hours" type="number" min="1" max="24" step="1" value="5" required></label><label for="validated-hours">Free hours already confirmed<select id="validated-hours"><option value="0">No confirmed validation</option><option value="3">3 hours confirmed</option><option value="4" disabled>4 hours confirmed · The Beach only</option></select></label></div></form><div class="result" aria-live="polite"><span>Indicative parking charge</span><strong class="total" id="parking-total">AED 100.00</strong><p class="small" id="parking-detail">No validated free hours applied.</p></div><p class="small">Select a benefit only after the outlet confirms it. Whole-hour examples exclude re-entry charges and partial-hour rounding. The Murjan daily cap is never applied to The Beach.</p></div>
<div class="panel"><span class="eyebrow">Avoid a validation mix-up</span><h2>Check before spending</h2><ol class="numbered"><li>Read the car park name at the entrance.</li><li>Ask whether your outlet validates that exact car park.</li><li>Confirm the spending threshold and eligible bill.</li><li>Validate your plate and check the final bill.</li><li>Observe the exit grace period.</li></ol><div class="actions">''' + link('https://jbr.ae/en/parking','Murjan official terms','button secondary') + link('https://www.thebeach.ae/en/faq','The Beach official FAQ','button secondary') + '''</div></div></section>
<section class="panel section article" id="guide"><h2>Plan a JBR visit without mixing payment rules</h2><h3>Murjan parking</h3><p>Use the participating-outlet information on JBR’s official parking page. It describes ticketless plate recognition and pay stations. Ask for help before reaching the exit if your plate or validated allowance is wrong. Do not treat the daily price cap as permission to leave a car overnight.</p><h3>The Beach JBR</h3><p>The Beach’s FAQ distinguishes its usual three-hour benefit from offers of up to four hours at selected venues. It excludes cart, van and kiosk receipts from validation. Check your outlet’s participation before relying on the benefit.</p><h3>Private parking and public bays</h3><p>Identify the operator before paying. A public bay’s signed zone and a destination car park’s plate-based system can require different payment actions. Keep the confirmation for the space you actually used.</p><h3>Choose by destination and walking route</h3><p>Find the venue or beach access point first, then check the pedestrian route from the proposed car park. Consider equipment, children and mobility needs when comparing a longer walk with a closer destination entrance. The published parking charge is only one part of that decision.</p><h3>Understand the calculator’s boundary</h3><p>For a five-hour stay with three confirmed free hours, the simple example has two chargeable hours. Re-entry, unconfirmed benefits or a different rounding policy can change the final bill. The calculator uses the selected car park’s rules and makes no claim about an empty space being available.</p></section>'''
jbr += faq([
 ('Is The Beach parking the same as Murjan parking?','No. They are separate car parks with separate validation conditions. Confirm the name at your entrance and whether your chosen outlet validates it.'),
 ('Does any AED 100 restaurant bill qualify?','No. Participation and bill eligibility matter. Ask the outlet before spending, and confirm which car park it validates.'),
 ('Can I add multiple validations together?','Do not assume so. Murjan’s terms state that validations cannot be accumulated. Confirm the applicable operator rule for your visit.'),
 ('Does The Beach have Murjan’s AED 200 daily cap?','The Beach FAQ used for this guide does not establish that cap. This page applies it only to Murjan.'),
 ('Is access to the beach destination the same as free parking?','No. Public access to the destination does not establish a free parking allowance.')]) + related([
 ('/parking/dubai-marina/','Nearby destination','Dubai Marina parking','Compare the mall’s weekday and weekend allowances.'),('/parking/dubai/','Public bays','Dubai parking guide','Read the zone sign and use the correct payment method.'),('/air-quality/dubai/','Plan your day','Dubai air quality','Check available model data and official monitoring links.')]) + sources([
 ('https://jbr.ae/en/parking','JBR: Murjan parking policy and participating outlets'),('https://www.thebeach.ae/en/faq','The Beach: parking and validation FAQ'),('https://www.thebeach.ae/en/getting-here','The Beach: official access information'),('https://www.parkin.ae/payfees-sms','Parkin: public-bay payment guidance')],
 'The calculator uses whole-hour visits up to 24 hours and confirmed free hours only. Murjan is capped at AED 200 within that period; no cap is assumed for The Beach. This is not a guarantee of the operator’s final bill.')
page('/parking/jbr/','JBR Parking: Murjan vs The Beach Fees & Calculator','Compare Murjan and The Beach JBR parking, spending-validation rules, indicative charges and payment steps using separate official operator sources.',
 'JBR parking: Murjan and The Beach compared','Choose the right car park, check the validation conditions and estimate a visit with the correct rules.',jbr,tool='parking',category='Parking UAE',jumps=[('comparison','Compare car parks'),('tool','Cost estimate'),('guide','Plan the visit'),('faq','Questions'),('sources','Sources')])

dewa_map = 'https://www.dewa.gov.ae/en/consumer/ev-community/ev-green-charger-stations'
evrows = [(e(record['title']), e(record['access']), ', '.join(e(c['type']) for c in record['connections']), e((record['verifiedAt'] or 'Not supplied')[:10]), link(record['sourceUrl'],'Source record')) for record in EV['records']]
ev = f'''<div class="notice"><strong>Historical directory, with dates shown</strong><p>This finder uses {len(EV['records'])} filtered Open Charge Map records from an export dated <span id="ev-snapshot-date">22 April 2026</span>. Many were last verified in 2017–2019. Coverage is incomplete and a listed operational status does not establish present access or an unoccupied charger.</p><p>{link(dewa_map,'Use DEWA’s official map for current charger information')}</p></div>
<section class="panel section" id="tool"><div class="section-heading"><div><span class="eyebrow">Search the directory snapshot</span><h2>Find a listed location</h2></div><a class="button" href="{dewa_map}">Open DEWA live map</a></div>
<div class="filters"><label class="filter-search" for="ev-search">Area, place or operator<input id="ev-search" type="search" placeholder="Try Marina, a hotel or DEWA" autocomplete="off"></label><label for="ev-connector">Connector<select id="ev-connector"><option value="">All listed types</option></select></label><label for="ev-power">Listed minimum power<select id="ev-power"><option value="">Any or unknown</option><option value="7">7 kW or more</option><option value="22">22 kW or more</option><option value="50">50 kW or more</option><option value="100">100 kW or more</option></select></label><label class="filter-access" for="ev-access">Access label<select id="ev-access"><option value="">All listed access types</option></select></label></div>
<div class="actions"><button type="button" class="button secondary" id="locate-ev">Sort nearest to me</button><button type="button" class="button secondary" id="reset-ev">Reset filters</button></div><p class="small" id="location-status" role="status"></p><p class="finder-summary" id="station-count" role="status">Loading the dated directory…</p>
<div class="finder-layout"><div><div class="station-list" id="station-list" aria-label="Matching charging locations"></div><div class="empty" id="ev-no-results" hidden><strong>No matching locations</strong><p>Try broader filters or use the official DEWA location map. This dataset does not cover every Dubai charger.</p></div></div>
<aside class="panel station-map"><span class="eyebrow">Selected location</span><h3 id="map-title">Select a directory location</h3><p id="map-description">Check the access label and source verification date before travelling.</p><iframe id="ev-map" title="Selected charging-location map" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe><div class="actions"><a class="button secondary" id="map-directions" href="{dewa_map}">Get directions</a><a class="button secondary" id="map-source" href="https://openchargemap.org/">Source record</a></div><p class="small" id="map-updated"></p><p class="small">Map © OpenStreetMap contributors. Opening a map or directions uses that provider’s service. Nearest sorting uses straight-line distance, not driving time.</p></aside></div></section>
<section class="panel section article" id="guide"><h2>Check the charger before the journey</h2><ol class="numbered"><li><strong>Confirm the vehicle connection.</strong> Match the actual connector and your vehicle’s supported charging system. An unknown connector in this directory is not a compatibility assurance.</li><li><strong>Check access conditions.</strong> A charger at a hotel or business may require customer access, a reservation, payment or staff assistance. Read the visible conditions and ask the operator.</li><li><strong>Verify current operation.</strong> The old directory label is not live occupancy. Check the operator’s current map and plan an alternative location.</li><li><strong>Check the actual price.</strong> Operator charging costs, parking charges and access conditions are separate. Use the current operator quote.</li></ol>
<h3>DEWA access and charging costs</h3><p>DEWA’s service page describes registered-account and guest use. Its published registered-user charging rates are AED 0.70/kWh plus VAT for AC and AED 1.20/kWh plus VAT for DC. Guest-mode arrangements and any parking charges should be checked separately with the operator.</p>
<p>Use the {link('/utilities/ev-charging-calculator/','EV charging-cost calculator')} to explore an energy-cost assumption. Battery size, charge added and losses are different inputs; a directory power figure does not predict a guaranteed charging time.</p>
<h3>How this directory was prepared</h3><p>The source is a pinned UAE export, filtered to contributor records under CC BY 4.0 that explicitly identify Dubai. Closed, delisted and restricted submissions were excluded using the source lookup definitions. Original source verification dates and access caveats are retained. Geographic filtering and old source data can omit valid current chargers.</p></section>
<section class="panel section"><h2>Browse the source dates</h2><details><summary>Open the complete dated location table</summary>{table(['Location','Access label','Connector types','Source verification','Reference'],evrows,'Historical source records, not verified current availability.')}</details></section>'''
ev += faq([
 ('Does this finder show whether a charger is free right now?',f'No. It is a dated location directory. Use the {link(dewa_map,"DEWA live location map")} or the relevant operator service to check current information.'),
 ('Are all Dubai chargers included?','No. The export, licensing filter and conservative location matching produce incomplete coverage. An empty search result does not mean no charger exists in that area.'),
 ('Does a Tesla-labelled location accept every electric vehicle?','Do not assume so. Check the actual connector, vehicle compatibility, network access and venue conditions with the operator.'),
 ('Is the listed power the charging speed I will get?','No. Vehicle limits, battery state, equipment and other conditions affect charging. A listed maximum is not a performance guarantee.'),
 ('Do you store my location?', 'The nearest-sort feature calculates distances in your browser after you grant permission. It does not send your coordinates to IonicRide. Opening third-party maps or directions is governed by that provider’s terms.')]) + related([
 ('/utilities/ev-charging-calculator/','Ownership costs','Estimate charging energy cost','Use your own price and charging assumptions.'),('/parking/dubai-marina/','Destination planning','Dubai Marina parking','Check destination-specific parking rules.'),('/parking/jbr/','Destination planning','JBR parking','Compare Murjan with The Beach before choosing a car park.')]) + sources([
 ('https://github.com/openchargemap/ocm-export/tree/' + EV['sourceCommit'] + '/data/AE','Pinned Open Charge Map UAE export'),
 ('https://openchargemap.org/','Open Charge Map Contributors'),('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0 licence'),
 (dewa_map,'DEWA: official charger location map'),('https://www.dewa.gov.ae/en/about-us/service-guide/consumer-services/ev-charging','DEWA: EV charging service and published rates')],
 'Location data © Open Charge Map Contributors, CC BY 4.0. Filtered and reformatted by IonicRide. Export date: 22 April 2026. Fetching the export in December does not change the source verification dates. Operational labels are historical directory conditions, not live occupancy.')
page('/transport/dubai-ev-charging-stations/','Dubai EV Charging Stations: Dated Directory & DEWA Map','Search a dated Dubai EV charger directory by location, connector and access, see source verification dates and open DEWA’s official map for current information.',
 'Dubai EV charging stations','Search listed locations, compare connectors and access conditions, and verify current information with the operator before setting off.',ev,tool='ev',category='Electric mobility UAE',image='mobility.webp',jumps=[('tool','Find a location'),('guide','Before you charge'),('faq','Questions'),('sources','Data sources')])

parking_data = json.loads((ROOT / 'assets/uae-tools/data/uae-parking-directory.json').read_text())
parking_cards = []
for place in parking_data['locations']:
    details = ''
    for label, key in [('Free allowance / validation', 'freeAllowance'), ('Parking access hours', 'parkingHours'), ('Venue / shopping hours', 'venueHours')]:
        details += f'<dt>{e(label)}</dt><dd>{e(place.get(key) or "Not published in the reviewed official source; confirm with the venue.")}</dd>'
    rates = table(['Parking period / condition', 'Published charge'], [(e(row['label']),e(row['price'])) for row in place['tariffs']]) if place['tariffs'] else '<p class="small">No complete official tariff table was available in the reviewed sources. Confirm the charge before parking; this does not imply free parking.</p>'
    phone = place.get('phone')
    contact = '<p>No verified public number listed. Use the official venue contact page or a staffed guest-services desk.</p>'
    if phone:
        digits = ''.join(c for c in phone if c.isdigit() or c=='+')
        if 'whatsapp' in place['contactLabel'].lower():
            href = place.get('contactUrl') or 'https://api.whatsapp.com/send/?phone=' + ('971' + digits if digits.startswith('800') else digits.lstrip('+'))
            contact = '<p>' + link(href, 'WhatsApp: ' + phone, 'action') + '</p>'
        else: contact = '<p>' + link('tel:' + digits, 'Call ' + phone, 'action') + '</p>'
        contact += '<p class="small">' + e(place['contactLabel']) + '</p>'
    official = ''.join('<li>' + link(row['url'],row['title']) + '</li>' for row in place['sources'])
    keywords = ' '.join(str(place.get(key,'')) for key in ['name','emirate','area','id','mapQuery']).lower()
    parking_cards.append(f'<details class="parking-place panel" data-parking-place id="{e(place["id"])}" data-name="{e(place["name"])}" data-emirate="{e(place["emirate"])}" data-place-type="{e(place["type"])}" data-search="{e(keywords)}"><summary><span class="eyebrow">{e(place["emirate"])} · {e(place["type"])}</span><span class="place-name">{e(place["name"])}</span><span class="small">{e(place["area"])} · Open parking details and help</span></summary><div class="parking-body"><h3>Parking rates and time allowances</h3><p>{e(place["parkingSummary"])}</p>{rates}<dl class="parking-facts">{details}</dl><div class="parking-help"><h3>Help finding your parked car</h3><p>{e(place["lostCarHelp"])}</p><p><strong>Help point / kiosk:</strong> {e(place.get("helpPoint") or "Exact location not published in the reviewed sources. Ask a staffed guest-services desk.")}</p>{contact}</div><p class="small">{e(place.get("notes") or "Read the official parking terms for current conditions.")}</p><p>{link(place["officialUrl"],"Official venue information")} · {link("https://www.google.com/maps/search/?api=1&query=" + __import__("urllib.parse",fromlist=["quote"]).quote(place["mapQuery"]),"Find the venue on a map")}</p><details class="place-sources"><summary>Official sources · checked {e(place["checkedOn"])}</summary><ul>{official}</ul></details></div></details>')
parking_content = (ROOT / 'templates/parking-directory-intro.html').read_text() + '<section class="parking-directory" aria-label="UAE parking places">' + ''.join(parking_cards) + '</section>' + faq([
    ('Can this page track my car?', 'No. It provides official help contacts and venue-published car-finding services. A venue may use your number plate, parking ticket or app to help locate the vehicle. No live tracking is provided by IonicRide.'),
    ('Are all the listed contacts security hotlines?', 'No. Each contact is labelled as security, guest services, a general enquiry line or a parking operator, as published by the source. Ask the team to connect you with parking assistance.'),
    ('Why are some charges or kiosk locations not shown?', 'Some venues do not publish the details in an accessible official source. They are marked unverified instead of being assumed free or given an invented location.')]) + sources([
    ('https://www.thedubaimall.com/en/plan-your-visit','Dubai Mall visitor information'),
    ('https://www.dubaiairports.ae/','Dubai Airports'),
    ('https://www.yasmall.ae/en/services/ticketless-parking','Yas Mall parking policy')],
    'The 64 location cards each include their own official sources and a check date. Charges, closures, event conditions and help desks may change. This is a selected directory, not an exhaustive list of every UAE venue. Unpublished details are marked explicitly.')
page('/parking/', 'UAE Parking: 50 Malls, Airports, Fees & Lost Car Help', 'Find parking fees, free hours and official help contacts for 50 UAE malls, five airports and nine landmarks. Search your venue for lost-car assistance and published kiosk locations.',
    'UAE parking, without the guesswork', 'One page for parking rates, time allowances and official help finding your car at 50 malls, major airports and well-known UAE destinations.', parking_content,
    tool='parking-directory', category='UAE parking', module='parking-directory.mjs', jumps=[('find-car','Find my parked car'),('directory','Search 64 places'),('faq','Questions'),('sources','Sources')])

marine_content = (ROOT / 'templates/marine.html').read_text() + faq([
    ('Are high and low tide times connected for every UAE city?', 'No. This page links to official port tide tables where verified, including named RAK ports. It does not invent a high/low table for cities without a verified feed.'),
    ('Does a small wave forecast mean it is safe to go out?', 'No. Check official warnings, local harbour information, your vessel and skipper capability, and current charts. Conditions can differ from the offshore forecast point.'),
    ('Are the figures observations?', 'They are model forecasts for a stated offshore coordinate, supplied by Xweather when available. Missing measurements remain unavailable. Provider or account restrictions can prevent a feed from loading.')]) + sources([
    ('https://www.xweather.com/docs/weather-api/endpoints/maritime','Xweather maritime forecast fields and coverage'),
    ('https://www.xweather.com/docs/weather-api/endpoints/forecasts','Xweather wind forecast fields'),
    ('https://albahar.ncm.gov.ae/?lang=en','National Center of Meteorology: Al Bahar'),
    ('https://www.rakports.ae/marine/','RAK Ports: tide tables and notices'),
    ('https://www.dm.gov.ae/20-services-restructured-for-simpler-seamless-customer-experience/','Dubai Municipality: 2026 transfer of fishing permit services')],
    'Seven representative offshore forecast points, with times in Asia/Dubai. Xweather marine forecasts update on the provider schedule; successful responses are cached for up to two hours. Forecast availability depends on provider coverage and account access. Model tides with an undocumented datum are not republished as official high/low tables.')
page('/marine/', 'UAE Tides, Marine Weather & Fishing Trip Planner', 'Check UAE offshore wind, gusts, waves and water temperature, official port tide tables and marine warnings for fishing and yacht trip planning.',
    'UAE tides and marine weather', 'Plan a fishing or yacht trip with coastal weather, official tide-table links and the information behind each forecast.', marine_content,
    tool='marine', category='UAE marine', module='marine.mjs', jumps=[('tool','Marine forecast'),('tides','Official tides'),('outlook','24-hour outlook'),('guide','Fishing and yachts'),('sources','Sources')])

(ROOT / 'docs/traffic-batch-pages.json').write_text(json.dumps(PAGES,indent=2)+'\n')
print(f'Built {len(PAGES)} utility pages with one all-currency converter.')
