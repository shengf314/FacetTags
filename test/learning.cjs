// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=["core","facets","adaptive","learning"].map(name=>fs.readFileSync(path.join(__dirname,"../src",name+".js"),"utf8")).join("\n");
const env=(extra={})=>vm.runInNewContext(source+"\n;({A:FTAdaptive,L:FTLearning,F:FT})",extra);
const {A,F}=env(),m=(title,abstract="",tags=[])=>({title,abstract,tags});
function ranked(index,reserved=new Set()){
  const iter=index.rank(reserved);
  for(;;){const r=iter.next();if(r.done)return Array.from(r.value);}
}
const words=(index,reserved)=>ranked(index,reserved).map(t=>t.word);
test("One vote per document, remove stale evidence after edits, repeated updates, trash or restore",()=>{
  const i=A.createIndex();
  const doc=m("QXRT QXRT QXRT","QXRT",["QXRT","Subject/QXRT"]);
  i.update(1,doc);i.update(1,doc);
  assert.equal(i.size(),1);assert.equal(ranked(i).length,0);
  i.update(2,m("QXRT"));assert.deepEqual(words(i),["QXRT"]);assert.equal(ranked(i)[0].n,2);
  i.update(2,m("other"));assert.equal(ranked(i).length,0);
  i.update(2,doc);i.update(1,null);assert.equal(i.size(),1);assert.equal(ranked(i).length,0);
  i.update(1,doc);assert.deepEqual(words(i),["QXRT"]);
  assert.equal(A.createIndex().size(),0);
});
test("Short bilingual terms and notation, without the base vocabulary, aliases or generic words",()=>{
  const i=A.createIndex();
  for(let id=1;id<=3;id++)i.update(id,m("研究空间转录组学的应用与分析 QXRT XRD — quantum tomography and Li–O₂","PrLMQ"));
  const terms=ranked(i,A.reserved(F.compile("表征/衍射 = XRD\n主题/旧名 = !QXRT")));
  const names=terms.map(r=>r.word);
  for(const word of ["空间转录组学","quantum tomography","Li-O2","PrLMQ"])assert.ok(names.includes(word),names);
  for(const word of ["QXRT","XRD","研究","应用","分析","quantum"])assert.ok(!names.includes(word),names);
  const hits=A.matcher(terms)(m("Li-O₂ quantum tomography","空间转录组学"),()=>false);
  assert.deepEqual(Array.from(hits,r=>r.tag),["Li-O2","quantum tomography","空间转录组学"]);
  assert.equal(hits[2].field,"abstract");assert.equal(hits[0].support,3);
});
test("Abstract-only abbreviations require three papers. Repeated manual terms generalize to earlier papers",()=>{
  const i=A.createIndex();
  for(let j=1;j<=2;j++)i.update(j,m("Study","HVZP in medicine",["主题/自监督表征","待读"]));
  assert.deepEqual(words(i),["自监督表征"]);
  i.update(3,m("other","HVZP in medicine"));
  const find=A.matcher(ranked(i));
  assert.equal(find(m("HVZP","自监督表征"),s=>s==="HVZP")[0].tag,"自监督表征");
  for(const s of ["HVZP2","AHVZP","hvzp","xhvzp"])assert.equal(find(m(s),()=>false).length,0);
  assert.equal(find(m("HVZP","",["主题/HVZP"]),()=>false).length,0);
  assert.equal(find(m("HVZP"),()=>false)[0].field,"title");
});
test("Bounded literal cache with case, dashes, duplicates and invalid records checked",()=>{
  const terms=A.validate([null,{word:"Bad = rule",n:4},{word:"a/b",n:3},{word:"<svg>",n:8},
    {word:"AB-CD",n:4},{word:"AB CD",n:4},{word:"XYZ",n:-1},{word:"ABC",n:1}]);
  assert.equal(terms.length,1);assert.equal(terms[0].word,"AB-CD");
  assert.equal(A.matcher(terms)(m("ab–cd"),()=>false)[0].tag,"AB-CD");
  const i=A.createIndex();
  for(let j=1;j<800;j++)for(let r=0;r<2;r++)i.update(j*2+r,m("XYZ"+j));
  assert.equal(ranked(i).length,A.limit);
  assert.equal(A.matcher(ranked(i))(m(words(i).slice(0,10).join(" ")),()=>false).length,6);
});
function simulation(){
  let now=0,timer=0,blocked=false,queries=0;
  const timers=new Map(),listeners=new Map(),reads=[],published=[],docs=new Map(),errors=[];
  const {L}=env({setTimeout:(fn,ms)=>{timers.set(++timer,{fn,ms});return timer;},clearTimeout:id=>timers.delete(id)});
  const win={addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:n=>listeners.delete(n)};
  for(let id=1;id<=53;id++)docs.set(id,m("QXRT"));
  const job=L.create({window:()=>win,now:()=>now,blocked:()=>blocked,
    ids:async()=>{queries++;return [...docs.keys()];},read:id=>{reads.push(id);return docs.get(id);},
    exclude:()=>new Set(),report:e=>errors.push(e),commit:list=>published.push(list)});
  const step=async()=>{
    const [key,{fn,ms}]=timers.entries().next().value;
    timers.delete(key);now+=ms;fn();await new Promise(setImmediate);
  };
  const drain=async()=>{for(let n=0;timers.size&&n<50;n++)await step();assert.equal(timers.size,0);assert.deepEqual(errors,[]);};
  return {step,drain,reads,listeners,docs,timers,job,published,queries:()=>queries,block:x=>{blocked=x;}};
}
test("Wait for idle library, yield on user input, bound batch size, cancel cleanly and stop polling",async()=>{
  const s=simulation();s.block(true);await s.step();assert.equal(s.queries(),0);
  s.block(false);await s.step();assert.equal(s.queries(),1);
  s.listeners.get("pointerdown")();await s.step();assert.equal(s.reads.length,0);
  await s.step();assert.ok(s.reads.length>0&&s.reads.length<=16);
  assert.equal(s.published.length,0);await s.drain();
  assert.equal(s.published.length,1);assert.equal(s.published[0][0].n,53);
  assert.equal(s.listeners.size,0);assert.equal(s.job.status().pending,false);
  s.job.enqueue([1,1,2]);s.job.stop();assert.equal(s.timers.size,0);
});
test("Change bursts rescore only unique changed IDs, including removal, with no new library query",async()=>{
  const s=simulation();await s.drain();s.reads.length=0;
  s.docs.delete(2);s.docs.set(5,m("new"));s.job.enqueue([5,2,2]);s.job.enqueue([2,5]);await s.drain();
  assert.equal(s.queries(),1);assert.deepEqual(s.reads,[5,2]);assert.equal(s.job.status().size,52);
  assert.equal(s.published[1][0].n,51);assert.equal(s.published.length,2);
});
test("Singular and plural votes share a chip, including denial, native tags and reserved extensions",()=>{
  const i=A.createIndex();
  i.update(1,m("Layered oxide and sodium-ion batteries"));
  i.update(2,m("Layered oxides and sodium-ion battery"));
  i.update(3,m("Layered Oxides and sodium-ion batteries"));
  const learned=ranked(i,A.reserved(F.compile("体系/钠电 = sodium-ion")));
  assert.deepEqual(learned.map(e=>e.word),["Layered oxide"]);
  assert.equal(learned[0].n,3);
  const match=A.matcher(learned);
  assert.equal(match(m("layered oxides"),()=>false).length,1);
  assert.equal(match(m("layered oxides","",["layered oxide"]),()=>false).length,0);
  assert.equal(match(m("layered oxide"),s=>A.identity(s)===A.identity("layered oxides")).length,0);
  assert.equal(A.identity("batteries"),A.identity("Battery"));
  assert.notEqual(A.identity("LiAs"),A.identity("LiA"));
});
test("Keep subscripted formulas whole and filter isolated composition fragments and prose",()=>{
  const i=A.createIndex();
  for(let j=0;j<5;j++)i.update(j,m("Achieving high-performance P2-Type cathodes with Fe1 Ni1 Na2 and LiFePO<sub>4</sub>"));
  assert.deepEqual(words(i),["LiFePO4"]);
  assert.equal(A.matcher(ranked(i))(m("LiFePO₄"),()=>false)[0].tag,"LiFePO4");
});
