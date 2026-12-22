#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import pathlib,os,sys,json,hashlib,base64,collections,unicodedata,datetime,http.client,ssl,urllib.parse
out=pathlib.Path(os.environ['BIBLE_EVIDENCE_DIR'])
H=lambda b:hashlib.sha256(b).hexdigest()
h='bf2b9fd3b29a81069db1052428ecc2b7631b5816a26090a57a67253ece47e224'
src=pathlib.Path('proof/control-text-e.txt').read_bytes();assert len(src)==136 and H(src)==h
(out/'control-original.bin').write_bytes(src)
raw=base64.b64decode(pathlib.Path('checkpoint-stage1.b64').read_bytes().removesuffix(b'\n'),validate=True)
assert H(raw)=='df502fc7e854ede4e9009d97c9ef192d3860f1c1a6ff341016dc2120ec38c79d'
(out/'checkpoint-restored.json').write_bytes(raw)
(out/'source-receipts.json').write_text(json.dumps([{'source':'proof/control-text-e.txt','bytes':len(src),'sha256':H(src),'encoding':'UTF-8'},{'source':'T1 artifact 17501197308 checkpoint.json','bytes':len(raw),'sha256':H(raw),'encoding':'ASCII','transport':'base64'}],indent=2)+'\n')
def strict_pairs(xs):
 d={}
 for k,v in xs:
  if k in d:raise ValueError('duplicate key')
  d[k]=v
 return d
def reject(x):raise ValueError(x)
cp=json.loads(raw.decode('ascii',errors='strict'),object_pairs_hook=strict_pairs,parse_constant=reject)
assert set(cp)=={'schema','source_sha256','next_token','counts'} and cp['schema']==1 and cp['source_sha256']==h and cp['next_token']==8
assert all(type(x) is int and x>0 for x in cp['counts'].values()) and sum(cp['counts'].values())==8
tokens=src.decode('utf-8',errors='strict').split()
assert cp['counts']==dict(collections.Counter(tokens[:8]))
resumed=collections.Counter(cp['counts']);resumed.update(tokens[8:])
whole=collections.Counter(tokens)
assert resumed==whole and sum(resumed.values())==17
def dump(c):return (json.dumps(dict(sorted(c.items())),ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode('ascii')
(out/'resumed.json').write_bytes(dump(resumed));(out/'single-run.json').write_bytes(dump(whole))
assert dump(resumed)==dump(whole)
(out/'T2.json').write_text(json.dumps({'F':'PASS','previous_run':50949759783,'previous_artifact':17501197308,'checkpoint_sha256':H(raw),'result_sha256':H(dump(whole)),'total':17,'distinct':len(whole),'python':sys.version,'unicode':unicodedata.unidata_version},indent=2)+'\n')
# B: public HTTPS retrieval of the Bible Project's published protocol,
# not battery C's as-yet unregistered proof URL.
url='https://raw.githubusercontent.com/calvinjohnssr/bible/f01646f868afc1994fb27a3ae174b88f7afe942d/ai/reference/lane-protocol.md'
expected='945df064c92f6bcda072cec319d0ca2d151c3ba010ac4dd20c78a1146297616a'
requested=url;history=[]
for _ in range(5):
 u=urllib.parse.urlsplit(url)
 assert u.scheme=='https' and u.netloc=='raw.githubusercontent.com' and u.path.startswith('/calvinjohnssr/bible/f01646f868afc1994fb27a3ae174b88f7afe942d/') and not u.query and not u.fragment
 c=http.client.HTTPSConnection(u.hostname,timeout=25,context=ssl.create_default_context())
 try:
  c.request('GET',u.path,headers={'Accept-Encoding':'identity','User-Agent':'Bible-Project-independent-verifier/1'})
  response=c.getresponse();status=response.status;headers=response.getheaders();b=response.read(1000001);assert len(b)<=1000000
 finally:c.close()
 history.append({'url':url,'status':status,'headers':headers,'utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'bytes':len(b),'sha256':H(b)})
 if status in (301,302,303,307,308):
  url=urllib.parse.urljoin(url,next(v for k,v in headers if k.lower()=='location'));continue
 break
else:raise ValueError('redirect limit')
(out/'B-original.bin').write_bytes(b)
(out/'B-receipt.json').write_text(json.dumps({'B':'PASS' if status==200 and H(b)==expected else 'FAIL','source_terms':'Project-authored public protocol; public GitHub raw resource; no third-party manuscript images or restricted texts','requested_url':requested,'final_url':url,'status':status,'history':history,'bytes':len(b),'sha256':H(b),'expected_sha256':expected},indent=2)+'\n')
assert status==200 and H(b)==expected
print('T2 checkpoint recovery and public HTTPS B PASS')
PY
