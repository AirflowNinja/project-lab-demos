import {runInNewContext} from "node:vm";
import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {buyer,payments,paise,migration} from "./engine.mjs";

test("compares only eligible quotes and calculates landed cost and break-even in paise",()=>{
 const m=buyer(), [first,second]=m.eligible(), details=m.assess();
 assert.equal(first.market,"Kolhapur");
 assert.equal(first.goods,1187500);
 assert.equal(first.fees,8906);
 assert.equal(first.cost,1268406);
 assert.equal(second.cost,1277250);
 assert.equal(second.cost-first.cost,8844);
 assert.ok(details.find(x=>x.id==="LS-01").issues.includes("Insufficient stock"));
 assert.ok(details.find(x=>x.id==="SN-01").issues.includes("Wrong quote date"));
 assert.ok(details.find(x=>x.id==="ST-01").issues.includes("Different grade"));
 m.setStress(first.id,"88.44");
 assert.equal(m.eligible(true)[0].cost,m.eligible(true)[1].cost);
 m.setStress(first.id,"88.45");
 assert.equal(m.eligible(true)[0].market,"Pune");
 assert.equal(m.eligible()[0].market,"Kolhapur");
});
test("late correction changes the decision; old replay cannot undo it",()=>{
 const m=buyer();
 m.saveBaseline();
 assert.equal(m.baseline().market,"Kolhapur");
 m.reviseSample();m.replaySample();
 assert.equal(m.eligible()[0].market,"Pune");
 assert.equal(m.assess().find(r=>r.id==="KL-01").revision,2);
 assert.equal(m.history().at(-1).outcome,"Exact duplicate; ignored");
 assert.throws(()=>m.add("KL-01","Kolhapur","2026-12-17","Grade A",2,"2600","720","0.75",800),/different values/);
});
test("custom requirements and quote validation handle no eligible or affordable option",()=>{
 const m=buyer();
 m.setScenario({qty:1000,targetDay:"2026-12-17",grade:"Grade A",budget:"2000"});
 assert.deepEqual(m.eligible().map(r=>r.market),["Pune"]);
 assert.ok(m.eligible()[0].cost>m.scenario().budget);
 m.clear();assert.equal(m.eligible().length,0);
 assert.throws(m.saveBaseline,/no eligible/);
 assert.throws(()=>m.add("Z","Market","2026-02-30","Grade A",1,"2000","100","0",1000),/valid quote date/);
 assert.throws(()=>m.add("Z","Market","2026-12-17","Grade A",1,"2000","100","101",1000),/fee/);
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

test("the shipped HTML wires the sourcing walkthrough controls",()=>{
 const page=readFileSync("docs/index.html","utf8");
 class Element {
  constructor(){this.value="";this.textContent="";this.events={};}
  addEventListener(name,fn){this.events[name]=fn;}
  replaceChildren(...children){this.children=children;this.value=children[0]?.value??"";}
  createTHead(){return this;} createTBody(){return this;} insertRow(){return new Element();}
  insertCell(){return new Element();} append(){} setAttribute(){} removeAttribute(){}
  press(){this.events.click({});}
  submit(fields){this.events.submit({preventDefault(){},currentTarget:{fields}});}
 }
 const dom=new Map([...page.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Element()]));
 runInNewContext(page.match(/<script>([\s\S]*)<\/script>/)[1],{
  document:{getElementById:id=>dom.get(id),createElement:()=>new Element(),querySelectorAll:()=>[]},
  window:{addEventListener(){}},location:{hash:"#mandi"},
  FormData:class {constructor(form){return Object.entries(form.fields);}},
  Intl
 });
 assert.match(dom.get("buyer-decision").textContent,/Kolhapur/);
 dom.get("buyer-stress").submit({id:"KL-01",extra:"150"});
 assert.match(dom.get("buyer-stress-result").textContent,/lowest is Pune/);
 dom.get("buyer-baseline").press();dom.get("buyer-correction").press();dom.get("buyer-replay").press();
 assert.match(dom.get("buyer-decision").textContent,/Pune/);
 assert.match(dom.get("buyer-baseline-result").textContent,/Kolhapur.*Pune/);
 assert.match(dom.get("mandi-message").textContent,/duplicate ignored/);
});
