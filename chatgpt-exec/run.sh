#!/usr/bin/env bash
set -euo pipefail
# L1 mechanical smoke only. Formal T1/T2 and battery are L3.
python3 - <<'PY'
import hashlib,json,os,pathlib,sys,unicodedata
p=pathlib.Path('proof/control-text-e.txt')
b=p.read_bytes()
assert len(b)==136 and hashlib.sha256(b).hexdigest()=='bf2b9fd3b29a81069db1052428ecc2b7631b5816a26090a57a67253ece47e224'
out=pathlib.Path(os.environ['BIBLE_EVIDENCE_DIR'])
(out/'control-original.bin').write_bytes(b)
(out/'build-smoke.json').write_text(json.dumps({'scope':'L1 mechanical smoke; not L3 acceptance','bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'python':sys.version,'unicode_data':unicodedata.unidata_version},indent=2)+'\n')
print('L1 lane manifest and original control bytes verified')
PY
