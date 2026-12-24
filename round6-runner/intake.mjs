import {intake,atomic,pack,packIdentity,packHashes} from './common.mjs';import path from 'node:path';
const [root,pin,out]=process.argv.slice(2);
try{const x=intake(root,pin,out);console.log(JSON.stringify(x.snap))}
catch(e){
 atomic(path.join(out,'intake.json'),{pack:{...packIdentity,file_hashes:packHashes,verified:false},status:'INTAKE_FAIL',pin_match:false,ai_subtree_match:false,mismatches:[String(e)]});
 let items=[];try{items=pack().items.map(x=>({id:x.id,class:x.class,outcome:'NOT_EXECUTED',reason:x.not_executable_reason||'Intake failed before browser start',assertions:[]}))}catch{}
 atomic(path.join(out,'results.json'),{pack:{...packIdentity,file_hashes:packHashes,verified:false},status:'INTAKE_FAIL',snapshot:{pin},items,summary:{items_total:items.length,executed:0,pass:0,fail:0,not_executed:items.length,run_valid:false}});
 process.exitCode=1;
}
