# UAE marine / tide source research

Checked 4 December 2026. Official primary sources only. Research notes for IonicRide.com, a commercial affiliate publisher. No credentials are recorded here; authenticated coverage tests remain separate.

## Recommended launch approach

Use the existing Xweather account for hourly offshore wind/weather and marine waves, provided its plan permits these endpoints and commercial display. Add prominent links to NCM warnings and relevant port / permit authorities. Show **“Official tide table not connected for this location”** where there is no verified station feed. A useful weather, official-tide-links and permit-check utility can launch without buying a second weather service. Do not fabricate high/low events or use a US tide station for UAE locations.

Do not label a weather interval “safe sailing” or “best fishing”; vessel, harbour, skipper, rules and local conditions matter. Label model forecasts with location coordinates, units, issue/fetch time, local timezone (Asia/Dubai / UTC+4), and source. Distinguish unavailable values from zero. Retain station name, coordinates, datum and local timezone if an official high/low table is later connected.

## Xweather: viable weather, no UAE station tide endpoint

| Endpoint | Official documented coverage / useful data | Implementation implication |
|---|---|---|
| `/tides/` | **US only**, predicted tidal information | Not a UAE high/low source. |
| `/tides/stations/` | US, Guam, Puerto Rico | No documented UAE tide station support. |
| `/maritime/{lat},{lon}` | Global; updated every 6 hours; -48 hours to +15 days; hourly default | Offshore marine weather is plausible for UAE, but actual returned availability must be tested at each offshore coordinate. |
| `/forecasts/{lat},{lon}` | Global; updates hourly; up to +15 days; supports 1-hour intervals | Separate endpoint for surface wind/gusts and weather. |

Official documentation:

- https://www.xweather.com/docs/weather-api/endpoints/tides
- https://www.xweather.com/docs/weather-api/endpoints/tides-stations
- https://www.xweather.com/docs/weather-api/endpoints/maritime
- https://www.xweather.com/docs/weather-api/endpoints/forecasts

**Maritime fields:** `loc.lat`, `loc.long`, `interval`, `periods[].timestamp`, `periods[].dateTimeISO`, `significantWaveHeightM` (metres), `primaryWaveDirDEG` (degrees), `primaryWavePeriod` (seconds), `primarySwellHeightM`, `primarySwellDirDEG`, `primarySwellPeriod`, `seaCurrentSpeedKTS` (knots), `seaCurrentDirDEG`, `seaSurfaceTemperatureC` (Celsius), `tidesM` and `surgeM` (metres). Fields can be null. This endpoint's tide documentation does **not** define a vertical datum or high/low event output. Treat `tidesM`, if returned, as a model tide series with an unverified datum; it is not a verified local chart-datum tide table. Best initial UI omits tide heights until Xweather clarifies provenance/datum and local validation. Hourly extrema would be estimates from samples, not official high/low predictions.

**Weather fields:** `periods[].windSpeedKTS`, `windGustKTS` (knots), `windDirDEG`, `windDir`, `tempC`, `pop` (percent), `visibilityKM`, `weather`, `dateTimeISO`. Do not use wind-wave data as a replacement for wind speed/gusts.

Public request templates (placeholders only, not an assertion of successful UAE payloads):

```text
# Offshore Dubai example; hourly is the documented maritime default
https://data.api.xweather.com/maritime/25.30,55.15?client_id=YOUR_ID&client_secret=YOUR_SECRET

# Hourly surface wind / weather at the same coordinate
https://data.api.xweather.com/forecasts/25.30,55.15?filter=1hr&limit=24&client_id=YOUR_ID&client_secret=YOUR_SECRET
```

Check plan access, returned coordinates, data nullability, local ISO timestamps, and cost headers for each location. An offshore point is not a harbour gauge. Server-side fetching avoids putting credentials in page source. Authentication is application/domain scoped; HTTPS and ID/secret are required. Maritime appears as a 5x endpoint in the endpoint catalogue, and account cost headers specify the actual charge multipliers; check `X-Cost-Tokens`, `X-Cost-Multipliers`, and plan quota before polling.

- Authentication / domain namespace: https://www.xweather.com/docs/weather-api/getting-started/authentication
- Endpoint catalogue / 5x maritime multiplier: https://www.xweather.com/docs/weather-api/endpoints
- Cost headers: https://www.xweather.com/docs/weather-api/getting-started/cost-headers
- Attribution is required; use a linked “Powered by Vaisala Xweather” credit: https://www.xweather.com/docs/weather-api/resources/attribution

## Open-Meteo: optional paid alternative, not free commercial production

The hosted free API is limited to noncommercial use. Its terms explicitly classify advertising and promotional activity as commercial. IonicRide affiliate use should use a paid commercial plan if this provider is selected. API data being CC BY 4.0 does not remove hosted-service restrictions. Pricing includes Marine API on commercial plans; the docs say customer access uses a customer-prefixed host and an `apikey` parameter. Confirm the marine customer host in the account/documentation rather than assuming the weather host works for every API.

- Terms: https://open-meteo.com/en/terms
- Pricing / commercial access: https://open-meteo.com/en/pricing
- Marine API documentation: https://open-meteo.com/en/docs/marine-weather-api
- Licence: https://open-meteo.com/en/license

`sea_level_height_msl` includes tides and other sea-level effects (including pressure), and is referenced to global mean sea level, **not Lowest Astronomical Tide**. Coastal/inland accuracy is limited; Open-Meteo explicitly says it is unsuitable for coastal navigation and does not replace a nautical almanac. Do not present it as safe chart tide height or convert it to chart datum using an invented offset. Currents/tides use about 8 km models. If included for education, label **“Model sea level relative to global MSL — not a navigation tide table.”**

Public no-key evaluation example (not for IonicRide commercial production):

```text
https://marine-api.open-meteo.com/v1/marine?latitude=25.30&longitude=55.15&hourly=wave_height,wave_direction,wave_period,sea_level_height_msl&timezone=Asia%2FDubai&forecast_days=3
```

## Official UAE marine warnings and tide-table destinations

| Destination | Verified official URL | What to publish |
|---|---|---|
| NCM Al Bahar | https://albahar.ncm.gov.ae/?lang=en | Official marine service link; JS-driven content. No public licensed machine tide API verified in this research. |
| NCM marine warnings | https://albahar.ncm.gov.ae/marine-warnings?lang=en | “Check official NCM marine warnings” link. Do not interpret an unavailable warning payload as “no warnings.” |
| NCM national warning portal | https://ew4all.ncm.gov.ae/?lang=en | Additional official current warnings destination. |
| NCM main English site | https://www.ncm.gov.ae/?lang=en | Stable marine forecast / warnings entry point. |
| RAK Ports annual tide tables | https://www.rakports.ae/marine/ | Verified actual UAE high/low and hourly predictions for Saqr, Ras Al Khaimah and Al Jazeera ports, 2026 and 2027. Use these only for their named port; do not substitute them for Dubai/Abu Dhabi/Fujairah. |
| Fujairah navigational information | https://fujairahport.ae/marine-centre/navigational-information/ | Static tidal levels stated relative to Fujairah Harbour Datum; not a dated daily high/low prediction. |
| Fujairah notices | https://fujairahport.ae/marine-centre/notice-to-mariner/ | Current local navigational notice destination. |
| Abu Dhabi Ports Harbour Master directions | https://www.adports.ae/port-users/circulars/harbour-master/harbour-master-diretions/ | Port directions, not a verified public daily tide-table feed. |
| Dubai Municipality permanent tidal station | https://www.dm.gov.ae/survey-department/permanent-tidal-station/ | Confirms local tide observation infrastructure; page is not a current prediction API. |

Verified downloadable tide tables:

- RAK Port 2026: https://www.rakports.ae/wp-content/uploads/2025/10/Ras-Al-Khaimah-Port-Tide-Table-for-2026.pdf
- Al Jazeera Port 2026: https://www.rakports.ae/wp-content/uploads/2025/10/Al-Jazeera-Port-Tide-Table-for-2026.pdf
- RAK Port 2027: https://www.rakports.ae/wp-content/uploads/2026/12/Ras-Al-Khaimah-Port-Tide-Prediction-for-2027.pdf

The RAK PDFs explicitly title times/heights of high and low waters, metres, and timezone +0400, and identify the Hydrographic Office, Saqr Port, Government of RAK as preparer. The text extraction does not state a datum; retain the original table and seek clarification before republishing heights as a chart-datum product. Publication is not itself a bulk-reuse licence—linking is the least-friction launch option.

NCM dated marine bulletin example proves official forecasts distinguish Arabian Gulf and eastern coast, and coastal/offshore conditions, with wind in knots and wave height in feet. The example is archived, **not current conditions**:
https://assets.ncm.gov.ae/assets/bulletins/2026/11/2-20261117001012.pdf

No current publicly accessible daily Dubai, Abu Dhabi or Fujairah high/low table or licensed API was verified. Do not describe source discovery as evidence of a connected live tide table.

## Official permit / local-rule links

| Area / task | Official destination | Editorial use |
|---|---|---|
| Dubai craft licensing | https://eservices.dmca.ae/en/Services/ServiceDetails/27f0f08b-612a-e711-80c3-00155de0c844 | Verify vessel registration/licensing requirements. |
| Dubai crew / pleasure driving licensing | https://eservices.dmca.ae/en/Services/ServiceDetails/e57ae05d-572a-e711-80c3-00155de0c844 | Verify skipper/crew licence category and current documents. |
| Dubai temporary marine driving licence | https://eservices.dmca.ae/en/Services/ServiceDetails/31f0b33f-2a51-e811-8449-000d3a25638a | Visitor / temporary operator information. |
| Dubai fishing permits, current authority | https://www.decca.gov.ae/services | Official Arabic services page lists recreational line-and-hook fishing permits for coastal areas specified in the permit. English index: https://decca.gov.ae/en/services (searchable but direct retrieval intermittently errors). |
| Abu Dhabi recreational fishing | https://ead.gov.ae/en/Experience-Green-Abu-Dhabi/Things-To-Know/Recreational-Fishing | Official guidance, weekly/annual licences and application route. |
| Abu Dhabi detailed factsheet | https://ead.gov.ae/-/media/Project/EAD/EAD/Documents/KnowledgeHub/Resources-and-Materials/EN-Recreational-Fishing-Factsheet-2023.pdf | 2023 reference for licences, prohibited locations, quantities and conservation; link and direct reader to current EAD/TAMM rather than hardcode every rule. |
| UAE federal fishing guidance / Hadaq | https://u.ae/en/information-and-services/environment-and-energy/animal-welfare/regulating-fishing-practices | Official starting point for rules, prohibited areas/species/seasons and Hadaq map. Some Dubai authority content is older than the transfer below. |
| Fujairah Environment Authority services | https://greenhub.fea.gov.ae/eservice/index.html | Official general enquiry/services destination. This research did not verify a specific current recreational shore-fishing permit service. Do not claim one or infer general fishing permission. |
| Fujairah official tourism fishing | https://tourism.fujairah.ae/destinations/fishing | Destination/charter context; it points visitors toward the Fujairah International Marine Club and licensed captains. It is not a fishing-permission map. |

**Dubai authority change verified:** Dubai Municipality announced on 20 August 2026 that recreational marine rod-and-line permits (and marine data requests) transferred to Dubai Environment and Climate Change Authority (DECCA). Avoid stale copy calling Municipality the current issuer. Official announcement: https://www.dm.gov.ae/20-services-restructured-for-simpler-seamless-customer-experience/

These links support “check current permissions, protected areas, skipper licence and notices before booking/launching.” They should not be rendered as definitive personalised legal clearance.
