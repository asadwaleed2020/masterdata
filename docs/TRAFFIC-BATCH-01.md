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
- The two air-quality pages now use **Vaisala Xweather**, supplied by the user instead of OpenWeather. Set the server-side environment variables `XWEATHER_CLIENT_ID` and `XWEATHER_CLIENT_SECRET` for the intended deployment. Store both as secrets. Never commit credentials or put them in HTML, browser JavaScript or a query string to IonicRide. A credential pair is configured for the private review; production Cloudflare Pages needs its own runtime configuration before publication.
- Air-quality responses use Xweather's default **US EPA / AirNow 0–500 AQI**, with six correctly labelled categories, city-centre coordinates, concentration units, GST timestamps and an hourly forecast. Only `valueUGM3` is displayed under micrograms-per-cubic-metre labels; PPB is not substituted. The current reading must be within six hours. Successful responses are cached for up to one hour, matching the provider's hourly updates; reference exchange data is cached for one hour. Visible attribution links to Vaisala Xweather.
- Xweather requests remain server-side and expose no credentials in JSON responses. Provider errors, missing entitlements and stale readings yield the existing unavailable state. Forecast failure does not discard a usable current reading. Follow the account's applicable plan, request multipliers, namespace and commercial-use terms before production launch; developer-trial terms limit use to testing.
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
