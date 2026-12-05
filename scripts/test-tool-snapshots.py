#!/usr/bin/env python3
"""Offline contract tests; test fixture numbers must never be published."""
import calendar
import datetime as dt
import importlib.util
from pathlib import Path
import json
import shutil
import tempfile
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("snapshots", ROOT/"scripts/update-tool-snapshots.py")
snaps = importlib.util.module_from_spec(spec)
spec.loader.exec_module(snaps)

NOW = dt.datetime(2031, 2, 10, 4, 15, 0, tzinfo=snaps.UTC)
def fixture(url):
    u = urlsplit(url)
    if u.hostname == "api.gold-api.com":
        m = u.path.split("/")[-1]
        return {"currency":"USD","symbol":m,"price":2000.0 if m=="XAU" else 25.5,"updatedAt":"2031-02-10T04:00:00Z"}
    if u.hostname == "api.frankfurter.dev":
        return [{"base":"AED","quote":"PKR","rate":76.5432,"date":"2031-02-10"},
                {"base":"AED","quote":"INR","rate":24.1234,"date":"2031-02-10"},
                {"base":"AED","quote":"USD","rate":0.27229,"date":"2031-02-10"}]
    if u.hostname == "api.aladhan.com":
        year,month = map(int,u.path.split("/")[-2:])
        return {"code":200,"data":[{
            "meta":{"method":{"id":16},"timezone":"Asia/Dubai"},
            "date":{"gregorian":{"day":str(d),"month":{"number":month},"year":str(year)},
                    "hijri":{"day":"12","month":{"en":"Muḥarram"},"year":"1452"}},
            "timings":dict(zip(snaps.PRAYERS,("05:00 (+04)","05:10 (+04)","06:30 (+04)","12:30 (+04)","15:00 (+04)","18:05 (+04)","19:20 (+04)")))
        } for d in range(1,calendar.monthrange(year,month)[1]+1)]}
    raise AssertionError(u.hostname)

def unavailable(url):
    raise OSError("test: provider outage")

class ToolSnapshotTests(unittest.TestCase):
    def test_validation(self):
        with self.assertRaises(ValueError):
            snaps.normalize_metal("XAU",{"symbol":"XAU","currency":"USD","price":float("nan"),"updatedAt":"2031-02-10T04:12:00Z"},NOW)
        with self.assertRaises(ValueError):
            snaps.normalize_metal("XAU",{"symbol":"XAU","currency":"USD","price":20,"updatedAt":"2031-02-11T04:12:00Z"},NOW)
        with self.assertRaises(ValueError):
            snaps.normalize_fx([{"base":"AED","quote":"PKR","rate":76,"date":"2031-01-31"}],NOW)
        payload=fixture("https://api.aladhan.com/v1/calendar/2031/2")
        payload["data"].pop(0)
        with self.assertRaises(ValueError):
            snaps.normalize_month(payload,2031,2)

    def test_static_output_and_stale_fallback(self):
        with tempfile.TemporaryDirectory() as dest:
            root=Path(dest)
            for section in ("gold","silver","currency","prayer"):
                for path in (ROOT/section).rglob("index.html"):
                    cp=root/path.relative_to(ROOT)
                    cp.parent.mkdir(parents=True,exist_ok=True)
                    # Strip existing provider data so tests are independent of the runner date.
                    cp.write_text(snaps.SEED.sub("", path.read_text()))
            data=root/"prayer/assets/initial-data.json"
            data.parent.mkdir()
            shutil.copy(ROOT/"prayer/assets/initial-data.json",data)
            changes,warnings=snaps.update(root,NOW,fixture)
            self.assertEqual(len(changes),23)
            self.assertFalse(warnings)
            for m, value in (("gold","236.15"),("silver","3.01")):
                page=(root/f"{m}/index.html").read_text()
                self.assertRegex(page,fr'data-metal="X[AUG]{{2}}"[^>]*>{value.replace(".", "[.]")}</span>')
                self.assertIn("Updated 08:00 GST",page)
            currency=(root/"currency/index.html").read_text()
            self.assertIn('id="conversion-total">76,543.20 PKR',currency)
            self.assertIn('Updated 08:15 GST',currency)
            self.assertIn('data-date="PKR">2031-02-10',currency)
            prayer=(root/"prayer/index.html").read_text()
            self.assertIn('value="2031-02-10"',prayer)
            self.assertIn('id="p-Fajr">5:10 AM',prayer)
            self.assertIn('Fast length: 12h 55m',prayer)
            self.assertIn("Updated 08:15 GST",prayer)
            self.assertEqual(len(json.loads(data.read_text())["months"]["dubai"]["2031-02"]),28)
            self.assertEqual(snaps.update(root,NOW+dt.timedelta(hours=1),fixture),( [], [] ))
            outage_changes,outage_warnings = snaps.update(root,NOW+dt.timedelta(hours=2),unavailable)
            self.assertFalse(outage_changes)
            self.assertEqual(len(outage_warnings),3)

if __name__ == "__main__":
    unittest.main()
