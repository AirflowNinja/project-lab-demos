export function buyer() {
  const grades = ["Grade A","Grade B"];
  const day = "2026-12-17";
  const samples = [
    ["PN-01","Pune",day,"Grade A",1,"2450","400","1",1200],
    ["NS-01","Nashik",day,"Grade A",1,"2300","1500","1",900],
    ["KL-01","Kolhapur",day,"Grade A",1,"2375","720","0.75",800],
    ["LS-01","Lasalgaon",day,"Grade A",1,"2260","600","1",350],
    ["SN-01","Sangamner","2026-12-16","Grade A",1,"2210","480","1",900],
    ["ST-01","Satara",day,"Grade B",1,"2100","520","1",900]
  ];
  const byId = new Map(), log = [];
  let scenario, baseline = null, stress = null;

  function moneyInput(value) {
    const v = String(value).trim();
    return paise(v.startsWith(".") ? "0"+v : v);
  }
  function whole(value,min,max,label) {
    const n = Number(value);
    if (String(value).trim()==="" || !Number.isSafeInteger(n) || n<min || n>max) throw Error(label+" must be a whole number from "+min+" to "+max+".");
    return n;
  }
  function validDay(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0,10)!==value) throw Error("Enter a valid quote date.");
    return value;
  }
  const gradeOf = (value) => {
    if (!grades.includes(value)) throw Error("Choose Grade A or Grade B.");
    return value;
  };
  function setScenario({qty,targetDay,grade,budget}) {
    const next = {qty:whole(qty,1,10000,"Quantity"),day:validDay(targetDay),grade:gradeOf(grade),budget:moneyInput(budget)};
    if (!next.budget) throw Error("Enter a budget above zero.");
    scenario = next;
  }
  function add(id,market,quoteDay,grade,revision,price,transport,fee,stock) {
    id=id.trim().toUpperCase(); market=market.trim();
    if (!/^[A-Z0-9-]{1,20}$/.test(id)||!market||market.length>40) throw Error("Use a quote ID of up to 20 letters, numbers or hyphens, and a market name of up to 40 characters.");
    const row={id,market,day:validDay(quoteDay),grade:gradeOf(grade),
      revision:whole(revision,1,10000,"Revision"),rate:moneyInput(price),travel:moneyInput(transport),
      bps:moneyInput(fee),stock:whole(stock,0,100000,"Available stock")};
    if(row.rate===0||row.bps>10000) throw Error("Quote price must be above zero and the fee cannot exceed 100%.");
    const versions = byId.get(id) ?? new Map();
    const highest = versions.size ? Math.max(...versions.keys()) : 0;
    const prior = versions.get(row.revision);
    if (prior) {
      if (JSON.stringify(prior)!==JSON.stringify(row)) throw Error("This quote ID and revision already contain different values. Use a new revision.");
      log.push({id,revision:row.revision,market,outcome:"Exact duplicate; ignored"});
      return "Exact duplicate ignored. No price changed.";
    }
    if (!byId.has(id)&&byId.size>=100) throw Error("This demo supports up to 100 quote IDs.");
    if (versions.size>=100) throw Error("This demo supports up to 100 revisions per quote.");
    if (versions.size) {
      const previous=versions.values().next().value;
      if (previous.market!==market || previous.day!==row.day || previous.grade!==row.grade) throw Error("Market, date and grade must match the existing quote ID. Use a new ID for a different quote.");
    }
    versions.set(row.revision,row); byId.set(id,versions);
    const outcome = row.revision < highest ? "Old revision retained; current unchanged" : highest ? "New revision adopted" : "New quote";
    log.push({id,revision:row.revision,market,outcome});
    return outcome+".";
  }
  function current() {return [...byId.values()].map(v=>v.get(Math.max(...v.keys())));}
  function reset() {
    byId.clear(); log.length=0; baseline=null; stress=null;
    setScenario({qty:500,targetDay:day,grade:"Grade A",budget:"13000"});
    for(const row of samples) add(...row);
  }
  function assess(withStress=false) {
    return current().map(r=>{
      const issues=[];
      if(r.day!==scenario.day) issues.push("Wrong quote date");
      if(r.grade!==scenario.grade) issues.push("Different grade");
      if(r.stock<scenario.qty) issues.push("Insufficient stock");
      const goods=Number((BigInt(r.rate)*BigInt(scenario.qty)+50n)/100n);
      const fees=Number((BigInt(goods)*BigInt(r.bps)+5000n)/10000n);
      const travel=r.travel+(withStress&&stress?.id===r.id ? stress.extra : 0);
      const cost=goods+fees+travel;
      return {...r,issues,goods,fees,travel,cost,effective:Math.round(cost/scenario.qty)};
    }).sort((a,b)=>Number(a.issues.length>0)-Number(b.issues.length>0)||a.cost-b.cost||a.id.localeCompare(b.id));
  }
  const eligible=(useStress=false)=>assess(useStress).filter(x=>!x.issues.length);
  function saveBaseline(){
    const w=eligible()[0];
    if (!w) throw Error("There’s no eligible quote to save.");
    baseline={...scenario,market:w.market,id:w.id,revision:w.revision,cost:w.cost};
    return "Baseline saved. Now apply the revised quote to compare against this decision.";
  }
  function reviseSample(){return add("KL-01","Kolhapur",day,"Grade A",2,"2550","720","0.75",800);}
  function replaySample(){return add(...samples[2]);}
  function setStress(id, extra){
    if(!eligible().some(x=>x.id===id)) throw Error("Choose an eligible quote to stress-test.");
    stress={id,extra:moneyInput(extra)};
  }
  function clear() {byId.clear(); log.length=0; baseline=null; stress=null;}
  reset();
  return {setScenario,add,reset,clear,assess,eligible,saveBaseline,reviseSample,replaySample,setStress,
    scenario:()=>({...scenario}),baseline:()=>baseline&&{...baseline},history:()=>log.slice(-20),stress:()=>stress&&{...stress}};
}

export function paise(text) {
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(text);
  if (!m) throw Error("Enter the rupee amount with at most two decimal places.");
  return Number(m[1])*100+Number((m[2]??"").padEnd(2,"0"));
}

export function payments() {
  const orders = new Map([["A",10000],["B",12000],["C",0]]);
  const moves = new Map([["p1",["A","payment",11000]],["r1",["A","refund",1000]],
    ["p2",["B","payment",9000]],["p3",["Z","payment",2000]]]);
  function validId(id) { if (typeof id !== "string" || !id.trim() || id.length > 32) throw Error("Enter an ID of 1–32 characters."); }
  function order(id,due) {
    validId(id);
    if (orders.has(id)) throw Error("Order ID already exists.");
    orders.set(id,paise(due));
  }
  function movement(id,orderId,kind,amount) {
    validId(id); validId(orderId);
    if (moves.has(id)) throw Error("Movement ID already exists.");
    const p = paise(amount);
    if (!["payment","refund"].includes(kind) || p <= 0) throw Error("Choose payment or refund and enter an amount greater than zero.");
    moves.set(id,[orderId,kind,p]);
  }
  function report() {
    const net = new Map();
    for (const [id,kind,amount] of moves.values()) net.set(id,(net.get(id)??0)+(kind==="payment"?amount:-amount));
    return [...new Set([...orders.keys(),...net.keys()])].sort().map((id)=>{
      const due=orders.get(id)??0, collected=net.get(id)??0, delta=collected-due;
      return {id,due,collected,delta,status:!orders.has(id)?"Unknown order":collected<0?"Refunds exceed payments":delta<0?"Underpaid":delta>0?"Overpaid":"Match"};
    });
  }
  return {order,movement,report};
}

export function migration() {
  const source=new Map([[1,100],[2,200]]);
  let target = new Map(source), events=[], checkpoint=0, active="Source", demoRan=false;
  const ordered=(m)=>[...m.entries()].sort((a,b)=>a[0]-b[0]);
  const equal=()=>JSON.stringify(ordered(source))===JSON.stringify(ordered(target));
  function write(id,amount) {
    if (!Number.isSafeInteger(id)||id<1||id>1_000_000||!Number.isSafeInteger(amount)||amount<0||amount>1_000_000) throw Error("Use a positive order ID and a non-negative amount, both up to 1,000,000.");
    source.set(id,amount); events.push({id,amount});
  }
  function demo() {
    if(demoRan) throw Error("Sample events already added. Use the form to add another change.");
    write(1,150); source.delete(2); events.push({id:2}); write(3,300); demoRan=true;
    return "Three source events added: update, delete and insert.";
  }
  function replay(crash=false) {
    const pending=events.slice(checkpoint);
    if (!pending.length) return 0;
    const draft=new Map(target);
    for (const ev of pending) {
      if ("amount" in ev) draft.set(ev.id,ev.amount); else draft.delete(ev.id);
      if (crash) throw Error("Crash simulated. Target and checkpoint stayed unchanged.");
    }
    target=draft; checkpoint+=pending.length;
    return pending.length;
  }
  function cutover() {
    if (!equal() || events.length !== checkpoint) throw Error("Cutover blocked. Replay all pending changes first.");
    active="Target";
    return "Reads switched to Target. Writes still go to Source in this simulation.";
  }
  function rollback(){active="Source";return "Reads switched back to Source. Both copies are intact.";}
  const state=()=>({source:ordered(source),target:ordered(target),checkpoint,active,pending:events.length-checkpoint,match:equal()});
  return {write,demo,replay,cutover,rollback,state};
}
