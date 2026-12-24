import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pack,packIdentity,H} from './common.mjs';

test('active pack binds generation 2 archive and 29-item register',()=>{
 const register=pack();
 assert.equal(packIdentity.generation,2);
 assert.equal(register.items.length,29);
 assert.deepEqual(register.items.filter(x=>!x.executable_in_runner).map(x=>x.id).sort(),['TEST-D57-F','TEST-D58-D','TEST-E-AT','TEST-S9-DEVICE'].sort());
 assert.match(register.items.find(x=>x.id==='TEST-D58-T5').steps[0],/snapshot's recent\.json/);
});
test('generation 1 identity and files remain intact',()=>{
 const archive=fs.readFileSync('round6-pack-generations/generation-1.zip');
 assert.equal(archive.length,60918);assert.equal(H(archive),'8d17a40bdf0eb45527cb043f0883f301a3b5dc007ee3774e916ec6fdc08a2f88');
 assert.equal(H(fs.readFileSync('round6-pack-generations/generation-1/test-register.json')),'bacd9b339b6f41b77711fdf9ccf6a4e3202cd1d1266b0ddc853f253cb573fdb5');
});
test('replacing generation 2 register with generation 1 is rejected',()=>{
 const prior=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bible-gen2-register-'));
 try{
  fs.cpSync('round6-pack',path.join(tmp,'round6-pack'),{recursive:true});fs.cpSync('round6-pack-generations',path.join(tmp,'round6-pack-generations'),{recursive:true});
  fs.copyFileSync('round6-pack-generations/generation-1/test-register.json',path.join(tmp,'round6-pack/test-register.json'));process.chdir(tmp);
  assert.throws(()=>pack(),/pack mismatch test-register\.json/);
 }finally{process.chdir(prior);fs.rmSync(tmp,{recursive:true,force:true})}
});
test('wrong archive rejects even when active files are correct',()=>{
 const prior=process.cwd(),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bible-gen2-archive-'));
 try{
  fs.cpSync('round6-pack',path.join(tmp,'round6-pack'),{recursive:true});fs.cpSync('round6-pack-generations',path.join(tmp,'round6-pack-generations'),{recursive:true});
  fs.copyFileSync('round6-pack-generations/generation-1.zip',path.join(tmp,'round6-pack-generations/generation-2.zip'));process.chdir(tmp);
  assert.throws(()=>pack(),/pack archive mismatch/);
 }finally{process.chdir(prior);fs.rmSync(tmp,{recursive:true,force:true})}
});
