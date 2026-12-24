import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {verifyEntry23} from './entry23-verify.mjs';
export const H=b=>createHash('sha256').update(b).digest('hex');
export const atomic=(f,o)=>{fs.mkdirSync(path.dirname(f),{recursive:true});const t=f+'.tmp';fs.writeFileSync(t,JSON.stringify(o,null,2)+'\n',{flag:'w'});fs.renameSync(t,f)};
export const readJSON=f=>JSON.parse(fs.readFileSync(f,'utf8'));
export function files(root){
 if(!fs.lstatSync(root).isDirectory())throw Error('not a directory '+root);
 const result=[];
 function visit(dir){
  for(const n of fs.readdirSync(dir).sort()){
   if((n.startsWith('.')&&!(dir===root&&n==='.nojekyll'))||/[\x00-\x1f\\]/.test(n))throw Error('prohibited entry '+n);
   const f=path.join(dir,n),s=fs.lstatSync(f);
   if(s.isDirectory())visit(f);
   else if(s.isFile()&&!s.isSymbolicLink()){const b=fs.readFileSync(f);result.push({path:path.relative(root,f).split(path.sep).join('/'),bytes:b.length,sha256:H(b)})}
   else throw Error('nonregular entry '+f);
  }
 } visit(root);return result.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)
}
export const packHashes={
 'README.md':'bdb9d514d313e834ec39af7cdaa03f12cc9a21e15f90424b4af98d80c1b15952',
 'test-register.json':'2e37f40e582d2a635205673bedf0acacd8e16a3ee4deec043b1c7ec345352646',
 'runbook.md':'42a01c11d4be1a88551308222de8e209833da41a10cebe5f72307a6dfc141517',
 'GAPS.md':'a18b5272483e49c7756499595a8bbf0c25a0831e74fd5e856d338abb973d231f'
};
export const packIdentity=Object.freeze({generation:2,archive_file:'round6-pack-generations/generation-2.zip',archive_bytes:61063,archive_sha256:'df897fc14905dd6f7768e33b98e4a8faedd5515cbc8fab64e2fbbccb478f5946',archive_origin:'reproducibly reconstructed from published files and CW038/CW040 recipe'});
export function pack(){
 const archive=fs.readFileSync(packIdentity.archive_file);if(archive.length!==packIdentity.archive_bytes||H(archive)!==packIdentity.archive_sha256)throw Error('pack archive mismatch');
 for(const [f,h] of Object.entries(packHashes))if(H(fs.readFileSync(path.join('round6-pack',f)))!==h)throw Error('pack mismatch '+f);
 const r=readJSON('round6-pack/test-register.json');
 if(r.items.length!==29||new Set(r.items.map(x=>x.id)).size!==29||r.items.filter(x=>x.executable_in_runner).length!==25||r.controls.length!==3)throw Error('register count');
 return r;
}
export function intake(root,pin,out){
 const reg=pack();if(!/^[a-f0-9]{64}$/.test(pin))throw Error('invalid pin');
 const all=files(root),by=new Map(all.map(x=>[x.path,x]));
 const publisher=verifyEntry23(all,pin);
 const m=by.get('ai/manifest.json');if(!m||m.sha256!==pin)throw Error('manifest pin mismatch');
 const obj=readJSON(path.join(root,'ai/manifest.json'));
 if(!Array.isArray(obj.files)||obj.count!==obj.files.length)throw Error('manifest count');
 const names=new Set();
 for(const e of obj.files){
  if(typeof e.path!=='string'||!e.path.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!x.startsWith('.')&&!/[\x00-\x1f\\]/.test(x))||names.has(e.path)||e.path==='manifest.json')throw Error('bad/duplicate manifest path '+e.path);
  names.add(e.path);const row=by.get('ai/'+e.path);
  if(!row||row.bytes!==e.bytes||row.sha256!==e.sha256)throw Error('library mismatch '+e.path)
 }
 // Manifest is excluded from its own path set; its identity is the external pin.
 if(all.filter(x=>x.path.startsWith('ai/')&&x.path!=='ai/manifest.json').length!==names.size)throw Error('unlisted ai file');
 const pub=readJSON(path.join(root,'publication.json')).source_revision;
 if(pub?.manifest_sha256!==pin||pub?.manifest_file_count!==obj.count)throw Error('publication source_revision mismatch');
 atomic(path.join(out,'tree-inventory.json'),all);
 const snap={pack:packIdentity,pin,tree_inventory_sha256:H(fs.readFileSync(path.join(out,'tree-inventory.json'))),file_count:all.length,ai_manifest_file_count:obj.count,publication_source_revision:pub,publisher};
 atomic(path.join(out,'pack-identity.json'),{...packIdentity,file_hashes:packHashes});
 atomic(path.join(out,'intake.json'),{pack:packIdentity,pin_match:true,ai_subtree_match:true,mismatches:[],snapshot:snap});
 return {reg,snap,all};
}
