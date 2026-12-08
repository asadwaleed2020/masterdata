# Property Intelligence Centre (development only)

Source: Data Dubai (datadubai.ae), Continental Club Property, based on Dubai Land Department open data. Upstream aggregates CC BY 4.0, https://github.com/datadubai/dubai-real-estate-dld . Methodology: https://datadubai.ae/methodology/ . IonicRide selected and reformatted fields. Snapshot asOf in property/data/manifest.json. Not an official DLD service.

Run locally: python3 -m http.server 8765 from repository root; visit /property/. JSON loads over HTTP, not file://. No production navigation changed, no paid API, noindex preview.

Implemented: community/bedroom registered rent medians, affordability ranking (min 30 rental contracts), monthly sale trend tables/charts (min 10 qualifying observations for chart), project registry search, matched-segment yields, user input rent increase/yield/mortgage/commute calculators.

Important: project is not necessarily building. DLD's public rent CSV includes project but may not include a verified building ID. No building-level rents imported. Official real estate data: https://dubailand.gov.ae/en/open-data/real-estate-data/ ; Smart Rental Index: https://dubailand.gov.ae/en/eservices/rental-index-overview/rental-index/ . Do not bypass CAPTCHA or infer joins from names.

Building importer accepts a normalized, verified DLD CSV with contract_id, building_id, building_name, area, bedrooms, property_usage, no_of_prop, annual_amount, registration_date. Only residential single-property contracts, distinct IDs, minimum 10 per building/bedroom group. Resolve conflicting IDs before processing. Run python3 tools/property/aggregate_building_rents.py input.csv output.json --start YYYY-MM-DD --end YYYY-MM-DD --verified-source "source URL and verified join evidence". Load the aggregate JSON locally in the page. Raw records should not be published. The script is a utility, not a source of verified identities.

Sharjah comparison and finance inputs are illustrative, editable values, not DLD data or live traffic. Individual sales records are not imported; link to official transaction search. Market rent medians do not equal the official legal index. Rent increase bands sourced from Decree 43/2013, subject to the official index and other legal requirements.

Before production: verify CI, examine actual rendered page, decide refresh strategy, verify source dates and thin samples, review SEO community page methodology. Do not generate thin pages. 
