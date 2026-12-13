"""Synthetic test fixtures only; never published as grocery prices."""
import csv
import json
import tempfile
import unittest
from pathlib import Path
from import_prices import FIELDS, convert


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        self.catalog = root / "catalog.json"
        self.catalog.write_text(json.dumps([{"id": "test"}]))
        self.input = root / "input.csv"
        self.output = root / "output.json"
        self.row = dict(zip(FIELDS, (
            "test", "test--sample", "Synthetic product", "Synthetic brand",
            "500 g", "physical-branch", "Example Retailer", "Dubai",
            "Example Branch", "1.25", "2020-01-01",
            "https://example.invalid/product", "licensed-open-data",
            "Synthetic fixture only"
        )))

    def run_import(self, *rows):
        with self.input.open("w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        convert(self.catalog, self.input, self.output)
        return json.loads(self.output.read_text())

    def test_normalized_duplicate_rejected(self):
        with self.assertRaisesRegex(ValueError, "duplicate observation"):
            self.run_import(self.row, dict(self.row, retailer="example  RETAILER",
                                          branch="EXAMPLE  branch"))
        self.assertFalse(self.output.exists())

    def test_channels_remain_distinct(self):
        rows = self.run_import(self.row, dict(self.row, channel="historical"),
                               dict(self.row, channel="online"))
        self.assertEqual({r["channel"] for r in rows},
                         {"physical-branch", "historical", "online"})
        self.assertEqual(rows[0]["retailer"], "Example Retailer")
        self.assertEqual(rows[0]["observedAt"], "2020-01-01")

    def test_missing_brand_or_pack_rejected(self):
        for field in ("brand", "packSize"):
            with self.subTest(field=field):
                with self.assertRaisesRegex(ValueError, "empty required field"):
                    self.run_import(dict(self.row, **{field: ""}))

    def test_unknown_physical_branch_rejected(self):
        with self.assertRaisesRegex(ValueError, "specific physical branch"):
            self.run_import(dict(self.row, branch="unknown"))

    def test_conflicting_identity_rejected(self):
        with self.assertRaisesRegex(ValueError, "conflicting product identity"):
            self.run_import(self.row, dict(self.row, packSize="1 kg"))

    def test_invalid_rights_rejected(self):
        with self.assertRaisesRegex(ValueError, "invalid emirate or rights"):
            self.run_import(dict(self.row, rights="unknown"))


    def test_failed_import_preserves_previous_snapshot(self):
        self.run_import(self.row)
        previous = self.output.read_bytes()
        with self.assertRaisesRegex(ValueError, "duplicate observation"):
            self.run_import(self.row, self.row)
        self.assertEqual(self.output.read_bytes(), previous)

    def test_invalid_prices_rejected(self):
        for price in ("NaN", "Infinity", "-1", "0", "1.234", "100001"):
            with self.subTest(price=price):
                with self.assertRaisesRegex(ValueError, "invalid AED price"):
                    self.run_import(dict(self.row, price=price))

    def test_invalid_dates_rejected(self):
        for observedAt in ("2999-01-01", "2020-02-30", "20200101"):
            with self.subTest(observedAt=observedAt):
                with self.assertRaises(ValueError):
                    self.run_import(dict(self.row, observedAt=observedAt))

    def test_insecure_source_rejected(self):
        with self.assertRaisesRegex(ValueError, "HTTPS source required"):
            self.run_import(dict(self.row, sourceUrl="http://example.invalid/product"))


if __name__ == "__main__":
    unittest.main()
