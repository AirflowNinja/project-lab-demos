import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {mandi,payments,paise,migration} from "./engine.mjs";

test("sample price correction survives old batch replay without duplicate revisions",()=>{
 const m=mandi();
 assert.equal(m.replay(),0);
 assert.equal(m.correct(),true);
 assert.equal(m.correct(),false);
 assert.equal(m.replay(),0);
 assert.equal(m.history().length,3);
 assert.equal(m.latest().find(r=>r.market==="Pune").price,2450);
 assert.throws(()=>m.add({...m.latest().find(r=>r.market==="Pune"),price:1200}),/different price/);
 assert.throws(()=>m.add({...m.latest()[0],day:"2026-02-30"}),/valid date/);
});
test("payments and refunds use integer paise and identify exceptions",()=>{
 const p=payments();
 assert.equal(p.report().reduce((n,r)=>n+r.delta,0),-1000);
 p.order("NEW","100.50");p.movement("pay","NEW","payment","100.50");
 assert.equal(p.report().find(x=>x.id==="NEW").status,"Match");
 p.movement("refund","NEW","refund","0.01");
 assert.equal(p.report().find(x=>x.id==="NEW").delta,-1);
 assert.throws(()=>p.movement("refund","NEW","refund","1"),/already exists/);
 assert.throws(()=>paise("1.001"),/two decimal/);
});
test("migration rolls back a crashed batch and reconciles on replay",()=>{
 const d=migration();
 d.demo();
 const before=d.state();
 assert.equal(before.pending,3);
 assert.throws(d.cutover,/blocked/);
 assert.throws(()=>d.replay(true),/unchanged/);
 assert.deepEqual(d.state(),before);
 assert.equal(d.replay(),3);
 assert.deepEqual(d.state().target,[[1,150],[3,300]]);
 assert.equal(d.replay(),0);
 d.cutover(); assert.equal(d.state().active,"Target");
 d.rollback(); assert.equal(d.state().active,"Source");
});
test("published file contains the same tested engine and no external resources",()=>{
 const html=readFileSync("docs/index.html","utf8");
 const engine=readFileSync("engine.mjs","utf8").replace(/^export /gm,"");
 assert.ok(html.includes(engine));
 assert.doesNotMatch(html, /<(?:script|img|iframe|link)\b[^>]*(?:src|href)=/i);
 const seen=new Set();
 for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {assert.ok(!seen.has(id),id);seen.add(id);}
 for(const section of ["mandi","payments","migration"]) assert.ok(seen.has(section));
 new Function(html.match(/<script>([\s\S]*)<\/script>/)[1]);
});
