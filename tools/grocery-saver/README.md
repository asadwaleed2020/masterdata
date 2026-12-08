# IonicRide Grocery Saver — development branch
Status: prototype only. No government product records or price observations imported yet. Do not merge to main or publish as live data until the source is verified.

## Scope
37 starter grocery comparison groups based on common household purchases (not a verified Ministry product inventory). Keep only frequently purchased essentials such as eggs, milk, rice, oil, poultry, vegetables and water. Within a group, match exact brand, pack size, variant and specification before comparing prices. For fresh goods, use matching origin/grade/specification when available.

Official source: https://www.moet.gov.ae/en/essential-goods-prices-platform
Open data policy: https://www.moet.gov.ae/en/open-data-policy
Terms: https://www.moet.gov.ae/en/web/guest/terms-of-use

The government dashboard publishes price information, but a downloadable dataset/API and dataset-specific reuse conditions have not been confirmed. No automated requests to the government or retailers are enabled. Do not infer permission from public visibility.

## Import format
Create a CSV with these headers:
groupId,productId,productName,retailer,emirate,branch,price,observedAt,sourceUrl,rights,rightsEvidence

groupId must match a starter catalog ID downloaded from the preview. productId must be groupId followed by -- and a stable exact product identifier (barcode preferred). Use a different ID for each variant. observedAt is the observation date, not the import date. price is AED per exact pack, not a min/max category range. rights is own-observation, licensed-open-data or licensed-feed. rightsEvidence identifies the actual source and reuse basis. A label alone is not proof of permission.

Run:
python3 tools/grocery-saver/import_prices.py catalog.json observations.csv observations.json

Open grocery-saver/index.html, import observations.json, and test filters and basket totals. Imports stay in browser memory. Do not commit private raw data, receipts or unlicensed datasets. No external requests are made by the importer.

## Release gates
- Confirm actual source, dataset terms, units and date fields.
- Verify sample product observations against the original source.
- Confirm branch identifiers and pack matches.
- Add automated source adapter only for a permitted machine-readable source.
- Test ingestion, data freshness, duplicates, missing prices and basket arithmetic.
- Add hosted cache/database and monitoring only after the data source is established.
- Remove noindex and integrate into site navigation only after launch approval.
