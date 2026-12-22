#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import hashlib,json,os,pathlib,sys,unicodedata,subprocess
out=pathlib.Path(os.environ['BIBLE_EVIDENCE_DIR'])
b=pathlib.Path('proof/control-text-e.txt').read_bytes()
h=hashlib.sha256(b).hexdigest()
assert len(b)==136 and h=='bf2b9fd3b29a81069db1052428ecc2b7631b5816a26090a57a67253ece47e224'
(out/'control-original.bin').write_bytes(b)
(out/'source-receipt.json').write_text(json.dumps({'source':'proof/control-text-e.txt','bytes':len(b),'sha256':h,'encoding':'UTF-8','recorded_before_decode':True},indent=2)+'\n')
s=b.decode('utf-8',errors='strict')
assert s.endswith('\n') and len(s[:-1])==70 and len(s.split())==17
n=unicodedata.normalize('NFC',s).encode('utf-8')
(out/'derived-nfc.txt').write_bytes(n)
assert n==b and unicodedata.unidata_version=='15.0.0'
# An explicit nonidentity normalization control, kept separate from original evidence.
synthetic='α\u0313\u0301 ש\u05b8 a\u0304\n'.encode('utf-8')
(out/'synthetic-original.bin').write_bytes(synthetic)
sh=hashlib.sha256(synthetic).hexdigest()
(out/'synthetic-source-receipt.json').write_text(json.dumps({'bytes':len(synthetic),'sha256':sh,'encoding':'UTF-8'},indent=2)+'\n')
derived=unicodedata.normalize('NFC',synthetic.decode('utf-8',errors='strict')).encode('utf-8')
(out/'synthetic-derived.bin').write_bytes(derived)
assert derived!=synthetic
(out/'normalization.json').write_text(json.dumps({'form':'NFC','unicode':unicodedata.unidata_version,'original_sha256':sh,'derived_sha256':hashlib.sha256(derived).hexdigest(),'original_hex':synthetic.hex(),'derived_hex':derived.hex()},indent=2)+'\n')
try:
 b'\xff'.decode('utf-8',errors='strict')
 raise AssertionError('lossy decode allowed')
except UnicodeDecodeError:pass
assert subprocess.check_output(['bash','-c','printf %s BIBLE-L3-A'])==b'BIBLE-L3-A'
(out/'T1.json').write_text(json.dumps({'A':'PASS','E':'PASS','bytes':len(b),'sha256':h,'codepoints_excluding_lf':len(s[:-1]),'tokens':len(s.split()),'nfc_equal':n==b,'strict_decode_negative':'PASS','python':sys.version,'unicode':unicodedata.unidata_version},indent=2)+'\n')
# Start T2 checkpoint stage 1, after T1 assertions.
tokens=s.split()
from collections import Counter
cp={'schema':1,'source_sha256':h,'next_token':8,'counts':dict(sorted(Counter(tokens[:8]).items()))}
raw=(json.dumps(cp,ensure_ascii=True,sort_keys=True,separators=(',',':'))+'\n').encode('ascii')
(out/'checkpoint.json').write_bytes(raw)
(out/'checkpoint.sha256').write_text(hashlib.sha256(raw).hexdigest()+'  checkpoint.json\n')
print('T1 A/E PASS; T2 stage 1 checkpoint emitted')
PY
