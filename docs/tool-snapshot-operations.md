# IonicRide tool snapshot operations

The HTML already contains date-stamped fallback values from the same public feeds the browser uses. JavaScript still refreshes its interactive values. Gold and silver show the provider's observation time in Gulf Standard Time (GST); currency keeps each rate's observation date and labels when the HTML reference snapshot changed; prayer identifies the scheduled date and the calculated city-centre timetable. If a feed fails validation, the previous dated values stay in place; no sample rates enter production.

| Section | Existing provider | Output |
| --- | --- | --- |
| Gold, silver | Gold API XAU/XAG, USD per troy ounce | Gold and silver hubs, converted to indicative AED figures |
| Currency | Frankfurter v2, AED base | Converter, currency pairs, remittance and history pages |
| Prayer | AlAdhan method 16, UAE city-centre coordinates, GST | Dubai/UAE hub and six emirate pages, plus the month data used by the interactive viewer |

Gold and silver are not official Dubai jewellery-counter prices. Currency reference rates can differ from a provider's quote after fees and spreads. Prayer times are calculations, not a replacement for local official calendars or mosque times.

## Check the updater

From the repository root, with Python 3.10+:

```sh
python3 -B scripts/test-tool-snapshots.py
python3 -B scripts/update-tool-snapshots.py --dry-run
```

To refresh the checked-out snapshots, run the second command without `--dry-run`. It writes only the listed tool snapshots and the prayer calendar dataset. `--check-production` returns 0 for matching live hub seeds, 3 when live is behind, and 2 when a response cannot be checked. The first test command makes no network calls.

## Scheduled publishing

Once the workflow is on the repository's default `main` branch, **Refresh tool HTML snapshots** checks the feeds hourly at minute 17 or on manual dispatch. A non-fast-forward push fails without overwriting newer work; the next run reevaluates the current head. Identical observations do not generate commits.

If native Cloudflare Pages deployments are paused, publish without re-enabling them for every commit:

1. In the IonicRide Pages project's **Settings → Build → Deploy hooks**, create a deploy hook for **main**.
2. Save its URL only as the GitHub Actions repository secret `CLOUDFLARE_PAGES_DEPLOY_HOOK`. Treat this URL like a password.
3. Dispatch the default-branch workflow once; verify the new production deployment and no-JavaScript values. A successful hook request queues a build; it does not prove the build completed.

By default the hook may build at two-hour intervals to protect the account-wide [Cloudflare Pages Free build allowance](https://developers.cloudflare.com/pages/platform/limits/#builds) of 500 per month; at one build an hour, a 31-day month could use 744 before unrelated releases. If the current public HTML already matches, the workflow skips an unnecessary rebuild. Set GitHub's repository variable `CLOUDFLARE_PAGES_HOOK_INTERVAL_HOURS` to `1` only if the verified project/account quota can support it. An explicit manual dispatch bypasses the interval when a single urgent publish is needed. Without a hook, the job saves GitHub HTML but does not change paused production.

A future hourly public alternative on a Free Pages build budget is a narrowly routed scheduled Worker with KV and HTMLRewriter. That would need a KV binding, zone route authorization, exact route and cache safeguards, and independent production testing. It is not installed by this patch. The browser's existing direct refresh is not delayed by the Pages rebuild interval.
