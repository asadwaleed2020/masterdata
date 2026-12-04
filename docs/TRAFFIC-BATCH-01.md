# IonicRide traffic pages: batch 01

Eight selected pages are implemented on `feature/ionicride-traffic-batch-01`, based on `feature/ionicride-shopping-v1` at `b5ffebf766e2d3d43750d1b70f205a8fdc40700f`.

The three currency routes already existed and have been upgraded in place. Five other routes are new. Existing currency routes outside this batch keep their original assets and behavior.

| Page | Route |
| --- | --- |
| AED to PKR | `/currency/aed-to-pkr/` |
| AED to INR | `/currency/aed-to-inr/` |
| AED to PHP | `/currency/aed-to-php/` |
| Dubai air quality | `/air-quality/dubai/` |
| Abu Dhabi air quality | `/air-quality/abu-dhabi/` |
| Dubai Marina parking | `/parking/dubai-marina/` |
| JBR parking | `/parking/jbr/` |
| Dubai EV charging stations | `/transport/dubai-ev-charging-stations/` |

## Data and activation

- Currency uses a same-origin Cloudflare Pages Function, Frankfurter as a browser fallback, and a dated saved snapshot. Freshness validation rejects observations older than eight days. Reference rates are not actual exchange-house quotes. History and fee calculations display their assumptions.
- The two air-quality pages require the free OpenWeather key as the **server-side** Cloudflare Pages environment variable `OPENWEATHER_API_KEY`. Never commit the value or place it in HTML, browser JS or a query string to the IonicRide endpoint. Set it for the intended Preview/Production environment, then redeploy as needed for that environment. Until configured, both pages show an honest unavailable state with official monitoring links. They contain no fabricated readings.
- Air-quality responses use OpenWeather's 1–5 scale, a city-centre coordinate, concentration units, GST timestamps and a separate forecast. The server rejects current readings over six hours old. OpenWeather attribution is visible. Cache lifetimes are ten minutes for air data and one hour for reference exchange data.
- Parking facts were checked against the three separate official operator policies on 4 December 2026. Calculators use **whole-hour examples** because the sources do not establish partial-hour rounding. Marina spending/cinema benefits are not automatically stacked. Murjan's AED 200 daily cap never applies to The Beach.
- The EV finder includes **79** Open Charge Map contributor records under **CC BY 4.0**, from export commit `8e3bedca48ca94807d96b2f5e7ee02cffe63ae54`, dated **22 April 2026**. **71** were last verified in 2017–2019. This is explicitly a historical and incomplete directory, not live occupancy. Record verification dates and source access caveats are shown; a prominent DEWA live-map link is provided. No Open Charge Map API key is needed for this snapshot.
- Nearest-location sorting happens in the browser after permission and uses straight-line distances. Opening third-party maps or directions uses that third-party service.

## Checks

```sh
node --test tests/traffic-batch/core.test.mjs
python scripts/validate-traffic-pages.py
node --check assets/uae-tools/tools.mjs
node --check lib/uae-traffic-api.mjs
```

`scripts/build-traffic-pages.py` reproduces the eight HTML pages from the two checked-in data files and reviewed content. `scripts/refresh-traffic-data.py` refreshes reference-rate snapshots or imports a reviewed normalized charger export; source dates are preserved. No scheduled task or recurring external write is created.

The new pages are linked from the tools directory; the five new URLs are included in the page sitemap. Existing route names are preserved. This branch is ready for review; the production branch is not assumed and no production merge is performed.
