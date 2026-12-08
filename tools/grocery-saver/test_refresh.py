import unittest, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from refresh_ministry import parse
from apply_ministry_snapshot import apply
class ParserTests(unittest.TestCase):
    def fixture(self):
        cols=["No","Commodity","Units"]+["Store "+str(i) for i in range(10)]
        rows=["<tr>"+"".join("<th>"+c+"</th>" for c in cols)+"</tr>"]
        for i in range(8):
            rows.append("<tr><td>"+str(i)+"</td><td>Rice "+str(i)+"</td><td>KG</td>"+("<td>10.00 AED<br>5.00 KG</td>"*10)+"</tr>")
        return "<p>Last Updated: Nov 13, 2026</p><table>"+"".join(rows)+"</table>"
    def test_parse(self):
        r=parse(self.fixture())
        self.assertEqual(len(r["data"]),8)
        self.assertEqual(r["dataDate"],"2026-11-13")
        self.assertEqual(r["data"][0][2][0],[5,10])
    def test_mismatched_unit_quarantined(self):
        r=parse(self.fixture().replace("5.00 KG","5.00 L",1))
        self.assertIsNone(r["data"][0][2][0])
        self.assertEqual(len(r["excluded"]),1)
    def test_reviewed_snapshot_integration(self):
        r=parse(self.fixture())
        page='<meta content="noindex,nofollow"><div class="notice" data-ministry-date="2026-11-13">Ministry dashboard data date: historical</div><script>const stores=["old"];const data=[["old","kg",[]]];const by=()=>{};</script>'
        updated=apply(r,page)
        self.assertIn("80 historical/dated",updated)
        self.assertIn("Store 0",updated)
        with self.assertRaises(ValueError): apply(r,page.replace("2026-11-13","2026-11-14"))
        with self.assertRaises(ValueError): apply(r,page.replace("noindex,nofollow","index,follow"))
    def test_reject_invalid(self):
        with self.assertRaises(ValueError): parse(self.fixture().replace("10.00 AED","invalid"))
    def test_reject_missing_date(self):
        with self.assertRaises(ValueError): parse(self.fixture().replace("Last Updated:","Page updated:"))
    def test_reject_empty(self):
        with self.assertRaises(ValueError): parse("<html>Blocked</html>")
if __name__=="__main__": unittest.main()
