#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import pathlib,os,sys,json,hashlib,datetime,http.client,ssl,urllib.parse,subprocess,tempfile
out=pathlib.Path(os.environ['BIBLE_EVIDENCE_DIR'])
url='https://files.pythonhosted.org/packages/b7/ce/149a00dd41f10bc29e5921b496af8b574d8413afcd5e30dfa0ed46c2cc5e/six-1.17.0-py2.py3-none-any.whl'
expected='4721f391ed90541fddacab5acf947aa0d3dc7d27b2e1e8eda2be8970586c3274'
H=lambda b:hashlib.sha256(b).hexdigest()
u=urllib.parse.urlsplit(url);assert u.scheme=='https' and u.netloc=='files.pythonhosted.org'
c=http.client.HTTPSConnection(u.hostname,timeout=30,context=ssl.create_default_context())
try:
 c.request('GET',u.path,headers={'Accept-Encoding':'identity','User-Agent':'Bible-Project-dependency-verifier/1'})
 r=c.getresponse();status=r.status;headers=r.getheaders();b=r.read(1000001);assert len(b)<=1000000
finally:c.close()
wheel=out/'six-1.17.0-py2.py3-none-any.whl';wheel.write_bytes(b)
(out/'D-source-receipt.json').write_text(json.dumps({'requested_url':url,'final_url':url,'status':status,'redirects':[],'headers':headers,'utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'bytes':len(b),'sha256':H(b),'expected_sha256':expected,'source_terms':'MIT-licensed package, public PyPI distribution','pin_source':'https://pypi.org/project/six/1.17.0/#files'},indent=2)+'\n')
assert status==200 and H(b)==expected
with tempfile.TemporaryDirectory() as tmp:
 p=pathlib.Path(tmp);target=p/'installed';req=p/'requirements.txt';req.write_text('six==1.17.0 --hash=sha256:'+expected+'\n')
 cmd=[sys.executable,'-m','pip','install','--disable-pip-version-check','--no-index','--no-deps','--require-hashes','--find-links',str(out),'--target',str(target),'-r',str(req)]
 r=subprocess.run(cmd,capture_output=True);(out/'D-install.stdout').write_bytes(r.stdout);(out/'D-install.stderr').write_bytes(r.stderr);assert r.returncode==0
 test='import sys,pathlib;sys.path.insert(0,sys.argv[1]);import six;assert six.__version__=="1.17.0";assert pathlib.Path(six.__file__).is_relative_to(pathlib.Path(sys.argv[1]));assert six.ensure_text(b"Bible")=="Bible";print(six.__version__,six.__file__)'
 r=subprocess.run([sys.executable,'-I','-c',test,str(target)],capture_output=True);(out/'D-import.stdout').write_bytes(r.stdout);(out/'D-import.stderr').write_bytes(r.stderr);assert r.returncode==0
 (out/'D-result.json').write_text(json.dumps({'D':'PASS','version':'1.17.0','wheel_sha256':H(b),'python':sys.version,'offline_install':True,'import_from_isolated_target':True,'consumed_effect':'six.ensure_text(b"Bible") == "Bible"'},indent=2)+'\n')
print('D PASS')
PY
