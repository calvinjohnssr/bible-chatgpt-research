// Entry 23 publisher-issued whole-tree gate. No unpinned snapshot is eligible.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const H=b=>createHash('sha256').update(b).digest('hex');
export const ENTRY23_PIN='73b5942dc9f3b9be924211b6f61d35580d2e92af50d64e7c200f688e5ed16ca8';
export const ENTRY23_COMMIT='d12ed86c031adea55982bc571025cf0223224df3';
export const ENTRY23_TREE='820d9cd43d74fc73d43638d84f06c01536ffdd75';
const EXPECTED={
 'snapshot-inventory.json':'a1ce9a6116e1fafc07c31221e275f293d852b4cef90d687544a138d651f689f4',
 'publisher-shell-manifest.json':'c5fd540edfc242a2c3693f4ecda77dcb851de46709ec9776b7f3185b5e4039fc'
};
const load=name=>{const b=fs.readFileSync(new URL('./entry23/'+name,import.meta.url));if(H(b)!==EXPECTED[name])throw Error('publisher manifest digest mismatch '+name);return JSON.parse(b)};
const map=rows=>{if(!Array.isArray(rows))throw Error('not an inventory');const m=new Map();for(const x of rows){if(typeof x.path!=='string'||m.has(x.path)||!Number.isSafeInteger(x.bytes)||x.bytes<0||!/^[a-f0-9]{64}$/.test(x.sha256))throw Error('invalid inventory row '+x.path);m.set(x.path,x)}return m};
const same=(a,b)=>a?.bytes===b?.bytes&&a?.sha256===b?.sha256;
function reconcile(actual,expected,label){const a=map(actual),e=map(expected);if(a.size!==e.size)throw Error(label+' count '+a.size+' expected '+e.size);for(const [p,x] of e)if(!a.has(p)||!same(a.get(p),x))throw Error(label+' mismatch '+p);return a.size}
export function verifyEntry23(all,pin){
 if(pin!==ENTRY23_PIN)throw Error('no authenticated publisher shell inventory for requested pin');
 const inv=load('snapshot-inventory.json'),shell=load('publisher-shell-manifest.json');
 for(const m of [inv.snapshot,shell.shell_manifest])if(m.source_repo!=='calvinjohnssr/bible'||m.source_commit!==ENTRY23_COMMIT||m.source_tree_sha1!==ENTRY23_TREE)throw Error('publisher source identity mismatch');
 if(inv.snapshot.file_count!==281||inv.snapshot.total_bytes!==9758597||shell.shell_manifest.file_count!==82||shell.shell_manifest.total_bytes!==4553609)throw Error('publisher counts mismatch');
 const full=reconcile(all,inv.files,'whole tree'),shellCount=reconcile(all.filter(x=>!x.path.startsWith('ai/')),shell.files,'shell');
 const hidden=all.filter(x=>x.path.split('/').some(n=>n.startsWith('.')));
 if(hidden.length!==1||hidden[0].path!=='.nojekyll'||hidden[0].bytes!==0||hidden[0].sha256!=='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')throw Error('root .nojekyll absent or wrong');
 const total=all.reduce((s,x)=>s+x.bytes,0),shellBytes=all.filter(x=>!x.path.startsWith('ai/')).reduce((s,x)=>s+x.bytes,0);
 if(total!==9758597||shellBytes!==4553609)throw Error('publisher byte count mismatch');
 return {whole_tree_match:true,shell_match:true,whole_tree_count:full,shell_count:shellCount,total_bytes:total,shell_bytes:shellBytes,nojekyll_verified:true,publisher_commit:ENTRY23_COMMIT,publisher_tree_sha1:ENTRY23_TREE,publisher_manifest_hashes:EXPECTED};
}
