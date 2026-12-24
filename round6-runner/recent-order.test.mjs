import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseTimestamp,newestRecent,recentOrderEvidence} from './recent-order.mjs';
const row=(title,timestamp)=>({title,timestamp,link:'ai/'+title+'.md'});

test('parsed instants override lexical timezone ordering',()=>{
 const entries=[row('lexically-later','2026-12-24T00:30:00+02:00'),row('actually-later','2026-12-23T23:45:00Z')];
 assert.equal(newestRecent(entries).entry.title,'actually-later');
});
test('winner invariant under reversal and rotation without input mutation',()=>{
 const entries=[row('a','2026-12-23T10:00:00Z'),row('b','2026-12-23T13:00:00Z'),row('c','2026-12-23T11:00:00Z')];
 const before=JSON.stringify(entries),evidence=recentOrderEvidence(entries);
 assert.equal(evidence.winner.entry.title,'b');assert.ok(evidence.controls.every(x=>x.outcome==='PASS'));assert.equal(JSON.stringify(entries),before);
});
test('invalid timestamp anywhere rejects the feed',()=>{
 assert.throws(()=>newestRecent([row('bad','not-a-date'),row('new','2026-12-24T00:00:00Z')]),/invalid timestamp/);
});
test('calendar rollover is rejected rather than silently normalized',()=>{
 for(const value of ['2026-02-29T00:00:00Z','2026-04-31T00:00:00Z','2026-13-01T00:00:00Z','2026-01-01T24:00:00Z']) assert.throws(()=>parseTimestamp(value),/invalid timestamp/);
});
test('explicit timezone and supported precision are required',()=>{
 for(const value of ['2026-12-24T00:00:00','2026-12-24','2026-12-24T00:00:00.0001Z','2026-12-24T00:00:00-00:00',null]) assert.throws(()=>parseTimestamp(value),/invalid timestamp/);
});
test('valid leap day and milliseconds parse',()=>{
 assert.equal(parseTimestamp('2024-02-29T12:34:56.125Z'),1709210096125);
});
test('equal latest timestamps reject without choosing by position',()=>{
 const entries=[row('a','2026-12-24T00:00:00Z'),row('b','2026-12-24T00:00:00Z')];
 assert.throws(()=>newestRecent(entries),/unresolved newest timestamp tie/);
});
test('timezone aliases of the same latest instant are also ties',()=>{
 assert.throws(()=>newestRecent([row('a','2026-12-24T00:00:00Z'),row('b','2026-12-23T18:00:00-06:00')]),/unresolved newest timestamp tie/);
});
test('older ties do not obscure a unique latest entry',()=>{
 assert.equal(newestRecent([row('a','2026-12-23T00:00:00Z'),row('b','2026-12-23T00:00:00Z'),row('c','2026-12-24T00:00:00Z')]).entry.title,'c');
});
test('empty and malformed inputs reject',()=>{
 for(const value of [[],{},[null],[{timestamp:'2026-12-24T00:00:00Z'}]]) assert.throws(()=>newestRecent(value),/invalid recent/);
});
test('Entry 23 source feed hash and expected unique winner',()=>{
 const bytes=fs.readFileSync(new URL('./fixtures/recent-entry23.json',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'cc5bf8a98df0ba399988dc32e79e540b53def22ccc2196a45b5fa158ee54c960');
 const evidence=recentOrderEvidence(JSON.parse(bytes));
 assert.equal(evidence.entry_count,27);assert.equal(evidence.winner.index,26);assert.equal(evidence.winner.entry.timestamp,'2026-12-21T19:05:00-06:00');
 assert.ok(evidence.controls.every(x=>x.outcome==='PASS'));
});
