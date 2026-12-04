# IonicRide traffic pages: batch 01

Eight utility pages are implemented on `feature/ionicride-traffic-batch-01`, based on `feature/ionicride-shopping-v1`.

The currency tool is consolidated into one page. Ten former pair URLs permanently redirect to it with the pair selected. A directory covers 50 malls, five airports and nine landmarks. Marine weather is added alongside official tide-table links.

| Page | Route |
| --- | --- |
| All-currency daily converter | `/currency/` |
| UAE parking and lost-car help | `/parking/` |
| UAE marine, fishing and tide-table links | `/marine/` |
| Dubai air quality | `/air-quality/dubai/` |
| Abu Dhabi air quality | `/air-quality/abu-dhabi/` |
| Dubai Marina parking | `/parking/dubai-marina/` |
| JBR parking | `/parking/jbr/` |
| Dubai EV charging stations | `/transport/dubai-ev-charging-stations/` |

## Data and activation

- The all-currency page fetches ExchangeRate-API's open daily feed directly in the browser, with visible attribution. Its live response contained **166 currencies** during verification. Any supported pair is calculated from the same AED-base table. The update and next expected update times are shown in GST. A browser-saved feed is labelled when reused; data older than 48 hours is rejected. It checks on visit and when the next update is due while open. No API key, public rehosted rate feed, or scheduled external job is needed. The legacy Frankfurter endpoint remains for older tools, but is not the consolidated converter's source.
- The parking directory contains **64 places** across seven emirates: exactly 50 malls, five airports and nine landmarks. All records have official sources and check dates. **62** have a published contact; missing rates, parking access times and kiosk positions are explicitly unknown. Contact labels distinguish security, guest services, general enquiries, parking operators and WhatsApp. Shopping hours are not reused as parking hours. Published event exceptions, closures and source conflicts remain visible. Data lives in `assets/uae-tools/data/uae-parking-directory.json`; source research is in `research/parking-*.json`.
- Marine uses the same server-side Xweather credential pair at `/api/uae-tools/marine`. Live authenticated calls returned 48 sea and wind forecast periods for all seven representative offshore points. Forecasts cache for up to two hours, retain nulls, validate coordinates and separate wind from sea availability. Values are not safe-departure recommendations. Station-tide APIs exclude UAE; undocumented-datum model tide heights are deliberately omitted. Official named-port RAK tide tables and NCM warning links are supplied, with an explicit unavailable state for unconnected local high/low tables. Research: `research/marine-sources.md`.
- The two air-quality pages now use **Vaisala Xweather**, supplied by the user instead of OpenWeather. Set the server-side environment variables `XWEATHER_CLIENT_ID` and `XWEATHER_CLIENT_SECRET` for the intended deployment. Store both as secrets. Never commit credentials or put them in HTML, browser JavaScript or a query string to IonicRide. A credential pair is configured for the private review; production Cloudflare Pages needs its own runtime configuration before publication.
- Air-quality responses use Xweather's default **US EPA / AirNow 0–500 AQI**, with six correctly labelled categories, city-centre coordinates, concentration units, GST timestamps and an hourly forecast. Only `valueUGM3` is displayed under micrograms-per-cubic-metre labels; PPB is not substituted. The current reading must be within six hours. Successful responses are cached for up to one hour, matching the provider's hourly updates; reference exchange data is cached for one hour. Visible attribution links to Vaisala Xweather.
- Xweather requests remain server-side and expose no credentials in JSON responses. Provider errors, missing entitlements and stale readings yield the existing unavailable state. Forecast failure does not discard a usable current reading. Follow the account's applicable plan, request multipliers, namespace and commercial-use terms before production launch; developer-trial terms limit use to testing.
- Parking facts were checked against the three separate official operator policies on 4 December 2026. Calculators use **whole-hour examples** because the sources do not establish partial-hour rounding. Marina spending/cinema benefits are not automatically stacked. Murjan's AED 200 daily cap never applies to The Beach.
- The EV finder includes **79** Open Charge Map contributor records under **CC BY 4.0**, from export commit `8e3bedca48ca94807d96b2f5e7ee02cffe63ae54`, dated **22 April 2026**. **71** were last verified in 2017–2019. This is explicitly a historical and incomplete directory, not live occupancy. Record verification dates and source access caveats are shown; a prominent DEWA live-map link is provided. No Open Charge Map API key is needed for this snapshot.
- Nearest-location sorting happens in the browser after permission and uses straight-line distances. Opening third-party maps or directions uses that third-party service.

## Checks

```sh
node --test tests/traffic-batch/*.test.mjs
python scripts/validate-traffic-pages.py
node --check assets/uae-tools/tools.mjs
node --check lib/uae-traffic-api.mjs
```

`scripts/build-traffic-pages.py` reproduces the eight HTML pages from checked-in data, templates and reviewed content. `scripts/refresh-traffic-data.py` refreshes reference-rate snapshots or imports a reviewed normalized charger export; source dates are preserved. No scheduled task or recurring external write is created.

The pages are linked from the tools directory. The sitemap includes marine and removes the ten redirected currency pair URLs; existing currency and parking canonical routes are retained. This branch is ready for review; the production branch is not assumed and no production merge is performed.

## Next production deployment: Search Console parsing issue

The user reported `Parsing error: Missing ',' or '}'`. Include the affected page/template repair with the next new-post deployment; do not publish a separate production change now. The exact affected Search Console URL is still required to confirm the source. The checked-out HTML currently passes JSON-LD syntax validation; this does not establish that the reported live-page error is fixed.

Run `python scripts/validate-structured-data.py --require-complete` in the full production checkout before deployment. It validates every JSON-LD block with strict JSON parsing and rejects an incomplete checkout. Then check the affected public URL in Google's Rich Results Test and use Search Console's Validate Fix once the corrected page is deployed and publicly accessible. A successful syntax check does not guarantee rich-result eligibility.
