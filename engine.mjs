export function mandi() {
  const records = new Map();
  const key = (r) => JSON.stringify([r.market, r.commodity, r.variety, r.day]);
  function add(r) {
    for (const x of [r.market,r.commodity,r.variety]) {
      if (typeof x !== "string" || !x.trim() || x.length > 40) throw Error("Enter a market, commodity and variety (up to 40 characters each).");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.day) || !Number.isFinite(Date.parse(r.day)) ||
        new Date(r.day).toISOString().slice(0,10) !== r.day) throw Error("Enter a valid date.");
    if (!Number.isSafeInteger(r.revision) || r.revision < 1 || r.revision > 1_000_000 ||
        !Number.isSafeInteger(r.price) || r.price < 1 || r.price > 100_000_000) throw Error("Use a positive whole revision and price within the shown limits.");
    const id = key(r), history = records.get(id) ?? new Map(), prior = history.get(r.revision);
    if (prior && prior.price !== r.price) throw Error("This revision already has a different price.");
    if (prior) return false;
    history.set(r.revision, {...r});
    records.set(id, history);
    return true;
  }
  const seed = [
    {market:"Pune",commodity:"Onion",variety:"Red",day:"2026-12-17",revision:1,price:2300},
    {market:"Nashik",commodity:"Onion",variety:"Red",day:"2026-12-17",revision:1,price:2100},
  ];
  const replay = () => seed.reduce((count,row) => count + Number(add(row)),0);
  replay();
  const sort = (a,b) => a.day.localeCompare(b.day) || a.market.localeCompare(b.market) ||
    a.commodity.localeCompare(b.commodity) || a.variety.localeCompare(b.variety) || a.revision-b.revision;
  const history = () => [...records.values()].flatMap((versions) => [...versions.values()]).sort(sort);
  const latest = () => [...records.values()].map((versions)=>[...versions.values()].reduce((a,b)=>a.revision>b.revision?a:b)).sort(sort);
  return {add,replay,correct:()=>add({...seed[0],revision:2,price:2450}),history,latest};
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
