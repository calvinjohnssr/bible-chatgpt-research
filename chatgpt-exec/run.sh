#!/usr/bin/env bash
set -euo pipefail
cd "$GITHUB_WORKSPACE"
for f in round6-runner/*.mjs; do node --check "$f"; done
node --input-type=module <<'JS'
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {H,intake,pack,atomic,files} from './round6-runner/common.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'round6-fixtures-'));const out=path.join(process.env.BIBLE_EVIDENCE_DIR,'intake-fixtures.json');const results=[];
function fixture(){const dir=fs.mkdtempSync(path.join(root,'case-'));fs.mkdirSync(path.join(dir,'ai'));fs.writeFileSync(path.join(dir,'ai','example.md'),'fixture\n');const b=fs.readFileSync(path.join(dir,'ai','example.md'));const m={count:1,files:[{path:'example.md',bytes:b.length,sha256:H(b)}]};fs.writeFileSync(path.join(dir,'ai','manifest.json'),JSON.stringify(m));const pin=H(fs.readFileSync(path.join(dir,'ai','manifest.json')));fs.writeFileSync(path.join(dir,'publication.json'),JSON.stringify({source_revision:{manifest_sha256:pin,manifest_file_count:1}}));fs.writeFileSync(path.join(dir,'index.html'),'<main>fixture</main>');fs.writeFileSync(path.join(dir,'.nojekyll'),'');return {dir,pin};}
function test(name,mutate,expected){const {dir,pin}=fixture();let usePin=pin;let caught=null,snapshot=null;try{usePin=mutate(dir,pin)||pin;const v=intake(dir,usePin,fs.mkdtempSync(path.join(root,'out-')));snapshot=v.snap}catch(e){caught=String(e)}const pass=expected===null?!caught:!!caught&&caught.includes(expected);results.push({name,expected,caught,snapshot,pass});}
test('valid tree including .nojekyll',()=>null,null);
test('bad expected pin',()=> '0'.repeat(64),'manifest pin mismatch');
test('changed library body',d=>fs.writeFileSync(path.join(d,'ai','example.md'),'changed'),'library mismatch');
test('extra library body',d=>fs.writeFileSync(path.join(d,'ai','extra.md'),'extra'),'unlisted ai file');
test('missing library body',d=>fs.unlinkSync(path.join(d,'ai','example.md')),'library mismatch');
test('unapproved hidden file',d=>fs.writeFileSync(path.join(d,'.unexpected'),'x'),'prohibited entry');
test('symlink',d=>fs.symlinkSync('index.html',path.join(d,'link')),'nonregular entry');
test('publication pin mismatch',d=>fs.writeFileSync(path.join(d,'publication.json'),'{}'),'publication source_revision mismatch');
test('duplicate library path',d=>{const f=path.join(d,'ai','manifest.json');const m=JSON.parse(fs.readFileSync(f));m.files.push(m.files[0]);m.count=2;fs.writeFileSync(f,JSON.stringify(m));return H(fs.readFileSync(f))},'bad/duplicate manifest path');
test('manifest traversal',d=>{const f=path.join(d,'ai','manifest.json');const m=JSON.parse(fs.readFileSync(f));m.files[0].path='../index.html';fs.writeFileSync(f,JSON.stringify(m));return H(fs.readFileSync(f))},'bad/duplicate manifest path');
const shell=fixture(),before=intake(shell.dir,shell.pin,fs.mkdtempSync(path.join(root,'out-'))).snap;
fs.writeFileSync(path.join(shell.dir,'index.html'),'<main>different shell</main>');
const after=intake(shell.dir,shell.pin,fs.mkdtempSync(path.join(root,'out-'))).snap;
results.push({name:'G-3 shell mutation control',pass:before.pin===after.pin&&before.tree_inventory_sha256!==after.tree_inventory_sha256,before,after,scope:'Both valid library pins; different shell digest proves G-3 remains open'});
atomic(out,{node:process.version,pack:pack().counts,results});if(results.some(x=>!x.pass))process.exitCode=1;console.log(results.map(x=>x.name+': '+(x.pass?'PASS':'FAIL')).join('\n'));
JS
python3 - <<'PY'
import zipfile,pathlib,hashlib,os,json
out=pathlib.Path(os.environ['BIBLE_EVIDENCE_DIR'])
src=pathlib.Path('round6-pack')
files=sorted(src.iterdir())
assert [f.name for f in files]==['GAPS.md','README.md','runbook.md','test-register.json']
expected='8d17a40bdf0eb45527cb043f0883f301a3b5dc007ee3774e916ec6fdc08a2f88'
# Fixed attributes were described but their numeric values were not supplied.
# Enumerate ordinary ZIP writer metadata variants, never change source payload.
matches=[];candidates=[]
for system in [0,3]:
 for attrs in [0,0x20,0o600<<16,0o644<<16,0o100644<<16,0o100600<<16]:
  zpath=out/'round6-pack-reconstructed.zip'
  with zipfile.ZipFile(zpath,'w',compression=zipfile.ZIP_STORED) as z:
   for f in files:
    info=zipfile.ZipInfo('round6-pack/'+f.name,(1980,1,1,0,0,0));info.create_system=system;info.external_attr=attrs
    z.writestr(info,f.read_bytes())
  b=zpath.read_bytes();h=hashlib.sha256(b).hexdigest();candidates.append({'system':system,'attributes':attrs,'bytes':len(b),'sha256':h})
  if h==expected:
   matches.append(candidates[-1]);(out/'round6-pack-exact.zip').write_bytes(b)
zpath.unlink()
(out/'archive-reproduction.json').write_text(json.dumps({'expected':expected,'matches':matches,'candidates':candidates,'scope':'independent reconstruction from verified source files; no publisher original ZIP downloaded'},indent=2)+'\n')
print('outer archive exact matches:',len(matches))
PY
