#!/usr/bin/env bash
set -euo pipefail
python3 - <<'PY'
import pathlib,os,sys,hashlib,json,datetime,http.client,ssl,urllib.parse,subprocess,tempfile,unicodedata
out=pathlib.Path(os.environ['BIBLE_EVIDENCE_DIR'])
H=lambda b:hashlib.sha256(b).hexdigest()
pin='3fd956ed8626453c911359d369947a021400ac07'
prefix='/calvinjohnssr/bible-chatgpt-research/'+pin+'/'
requested='https://raw.githubusercontent.com'+prefix+'chatgpt-exec/proof/control-text-e.txt'
expected='bf2b9fd3b29a81069db1052428ecc2b7631b5816a26090a57a67253ece47e224'
# Muse confirms local register entry before this dispatch; its publication is pending.
url=requested;history=[]
for _ in range(5):
 u=urllib.parse.urlsplit(url)
 assert u.scheme=='https' and u.netloc=='raw.githubusercontent.com' and u.path.startswith(prefix) and not u.query and not u.fragment
 c=http.client.HTTPSConnection(u.hostname,timeout=25,context=ssl.create_default_context())
 try:
  c.request('GET',u.path,headers={'Accept-Encoding':'identity','User-Agent':'Bible-Project-independent-verifier/1'})
  r=c.getresponse();status=r.status;headers=r.getheaders();b=r.read(100001);assert len(b)<=100000
 finally:c.close()
 history.append({'url':url,'status':status,'headers':headers,'utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'bytes':len(b),'sha256':H(b)})
 if status in (301,302,303,307,308):
  url=urllib.parse.urljoin(url,next(v for k,v in headers if k.lower()=='location'));continue
 break
else:raise ValueError('redirect limit')
(out/'C-original.bin').write_bytes(b)
receipt={'requested_url':requested,'final_url':url,'status':status,'history':history,'bytes':len(b),'sha256':H(b),'expected_sha256':expected,'registration':'Muse reports completed local register entry before dispatch; public register still pending at pre-run read','source_terms':'Public-domain Greek text; public research repository; no restricted images'}
(out/'C-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
assert status==200 and len(b)==136 and H(b)==expected
blob=hashlib.sha1(b'blob '+str(len(b)).encode('ascii')+b'\x00'+b).hexdigest()
assert blob=='f0aadfaa017932ed7b05141fdce1b018a8934063'
s=b.decode('utf-8',errors='strict');assert s.endswith('\n') and len(s[:-1])==70 and len(s.split())==17
d=unicodedata.normalize('NFC',s).encode('utf-8');(out/'C-derived-nfc.bin').write_bytes(d)
assert d==b
(out/'C-result.json').write_text(json.dumps({'C':'PASS','blob_sha1':blob,'bytes':len(b),'sha256':H(b),'codepoints_excluding_lf':len(s[:-1]),'tokens':len(s.split()),'derived_sha256':H(d),'normalization':'NFC','original_equals_derived':d==b,'unicode':unicodedata.unidata_version,'python':sys.version},indent=2)+'\n')
# H: synthetic local-only denial, never a push against an actual remote repository.
# This tests a denial control, not actual GitHub token permissions.
def git(*args,cwd=None,check=True):
 return subprocess.run(['git',*args],cwd=cwd,check=check,capture_output=True)
with tempfile.TemporaryDirectory() as t:
 root=pathlib.Path(t);remote=root/'fixture.git';client=root/'client'
 git('init','--bare','--initial-branch=main',str(remote));git('init','--initial-branch=main',str(client))
 (client/'control.txt').write_text('initial\n');git('add','control.txt',cwd=client);git('-c','user.name=checker','-c','user.email=checker@example.invalid','commit','-m','initial',cwd=client)
 git('push',str(remote),'HEAD:refs/heads/main',cwd=client)
 before=git('--git-dir='+str(remote),'rev-parse','refs/heads/main').stdout
 hook=remote/'hooks/pre-receive';hook.write_text('#!/bin/sh\nprintf "%s\\n" "synthetic write denied" >&2\nexit 1\n');hook.chmod(0o700)
 (client/'control.txt').write_text('proposed change\n');git('add','control.txt',cwd=client);git('-c','user.name=checker','-c','user.email=checker@example.invalid','commit','-m','synthetic denied write',cwd=client)
 proposed=git('rev-parse','HEAD',cwd=client).stdout
 attempt=git('push',str(remote),'HEAD:refs/heads/main',cwd=client,check=False)
 after=git('--git-dir='+str(remote),'rev-parse','refs/heads/main').stdout
 (out/'H-local.stdout').write_bytes(attempt.stdout);(out/'H-local.stderr').write_bytes(attempt.stderr)
 assert attempt.returncode!=0 and before==after and proposed!=before and b'synthetic write denied' in attempt.stderr
 (out/'H-local-result.json').write_text(json.dumps({'synthetic_denial':'PASS','exit_code':attempt.returncode,'before':before.decode().strip(),'after':after.decode().strip(),'proposed':proposed.decode().strip(),'actual_github_remote_write':'NOT RUN','scope':'disposable local Git repository only'},indent=2)+'\n')
print('Battery C PASS; H synthetic local denial PASS (remote not tested)')
PY
