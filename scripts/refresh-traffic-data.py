#!/usr/bin/env python3
"""Refresh reference data or import a separately reviewed normalized OCM export."""
import argparse
import datetime
import json
from pathlib import Path
import re
import urllib.request

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--currency',action='store_true')
parser.add_argument('--ocm-normalized',type=Path)
args=parser.parse_args()
if not args.currency and not args.ocm_normalized:parser.error('Select --currency or --ocm-normalized PATH')
data_dir=ROOT/'assets/uae-tools/data'

def save(path,data):
    temp=path.with_suffix(path.suffix+'.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    temp.replace(path)

if args.currency:
    request=urllib.request.Request('https://api.frankfurter.dev/v2/rates?base=AED&quotes=PKR,INR,PHP',headers={'User-Agent':'IonicRide-reference-tools/1.0'})
    with urllib.request.urlopen(request,timeout=20) as response:rows=json.load(response)
    now=datetime.datetime.now(datetime.timezone.utc)
    assert isinstance(rows,list) and {row['quote'] for row in rows}=={'PKR','INR','PHP'}
    for row in rows:
        assert row['base']=='AED' and isinstance(row['rate'],(int,float)) and row['rate']>0
        date=datetime.datetime.fromisoformat(row['date']).replace(tzinfo=datetime.timezone.utc)
        assert -datetime.timedelta(days=1)<now-date<datetime.timedelta(days=8)
    save(data_dir/'currency-snapshot.json',{'source':'Frankfurter blended reference rates','sourceUrl':'https://frankfurter.dev/','retrievedAt':now.isoformat(),'rates':rows})
    print('Saved three dated reference-rate observations.')

if args.ocm_normalized:
    source=json.loads(args.ocm_normalized.read_text())
    assert re.fullmatch(r'[0-9a-f]{40}',source['sourceCommit'])
    assert source['attribution']['licence']=='CC BY 4.0'
    out={key:source[key] for key in ['sourceRepository','sourceCommit','sourceDate','fetchedAt','attribution','directoryNotice']}
    out['records']=[]
    for record in source['records']:
        assert record['provider']['id']==1 and record['provider']['licenceURL']=='https://creativecommons.org/licenses/by/4.0/'
        assert record['status']['id'] not in [150,200,210]
        assert record['access']['id'] in [1,4,5,6,7]
        assert 24.45<=record['lat']<=25.45 and 54.8<=record['lon']<=56.45
        out['records'].append({'id':record['id'],'title':record['title'],
            'address':', '.join(str(record['address'][key]) for key in ['AddressLine1','AddressLine2','Town'] if record['address'].get(key)),
            'town':record['address'].get('Town') or 'Dubai','latitude':record['lat'],'longitude':record['lon'],
            'operator':record['operator']['name'],'access':record['access']['label'],'accessConditions':record['access']['conditions'],
            'accessComments':record['access'].get('comments'),'status':record['status']['label'],
            'verifiedAt':record['verifiedAt'],'statusUpdatedAt':record['statusUpdatedAt'],'sourceUrl':record['sourceURL'],
            'connections':[{'type':c['type'],'powerKw':c['powerKW'],'quantity':c['quantity']} for c in record['connectors']]})
    assert out['records']
    save(data_dir/'dubai-ev-chargers.json',out)
    print(f'Saved {len(out["records"])} attributed locations. Source date remains {out["sourceDate"]}.')
