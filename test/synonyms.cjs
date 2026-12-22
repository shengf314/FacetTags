// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const source=["rules","core","facets","adaptive","personal","synonyms","learning"].map(s=>
  fs.readFileSync(path.join(__dirname,"../src",s+".js"),"utf8")).join("\n");
const {S,F,P,B}=vm.runInNewContext(source+"\n;({S:FTSynonyms,F:FT,P:FTPersonal,B:FT_PACKS})");
const rules=F.compile(B.general+"\n"+B.battery);
const meta=(title,tags=[],abstract="")=>({title,tags,abstract});
const base=()=>({rules,edits:P.empty(),zh:true,ignored:new Set()});
function propose(index,words=[],opts={}){
  const gen=index.rank(words.map(word=>({word,n:3})),{...base(),...opts});
  for(;;){const step=gen.next();if(step.done)return Array.from(step.value);}
}
test("Bilingual glossary prioritizes actual labels and distinguishes a possible new alias",()=>{
  const i=S.createIndex();
  i.update(1,meta("a",["层状氧化物","方法/LLM"]));
  i.update(2,meta("b",["layered oxides","大语言模型"]));
  const list=propose(i,["lattice oxygen"]);
  assert.deepEqual(list.map(s=>s.name).sort(),["层状氧化物","LLM","晶格氧"].sort());
  assert.equal(list.at(-1).extra,true);
  const first=list.find(s=>s.name==="层状氧化物");
  assert.ok(first.aliases.includes("layered oxides"));assert.equal(first.extra,false);
  assert.ok(!propose(i,[],{ignored:new Set([first.id])}).some(e=>e.name==="层状氧化物"));
  assert.ok(propose(i,[],{zh:false}).some(e=>e.name==="layered oxide"));
});
test("Repeated bilingual parentheticals discover unknown terms offline, count documents and retract stale votes",()=>{
  const i=S.createIndex();
  const paper=meta("光谱层析（spectral tomography）",[],"光谱层析 (spectral tomography)");
  i.update(1,paper);i.update(1,paper);
  assert.equal(propose(i,["spectral tomography"]).length,0);
  i.update(2,paper);
  const [r]=propose(i,["spectral tomography"]);
  assert.equal(r.reason,"paired");assert.equal(r.name,"光谱层析");assert.equal(r.n,2);
  i.update(2,null);assert.equal(propose(i,["spectral tomography"]).length,0);
  i.update(1,meta("Replaced"));i.update(3,paper);assert.equal(propose(i,["spectral tomography"]).length,0);
});
test("Match explicit expansions in both directions. Reject ambiguous initials, broad rules and co-occurrence",()=>{
  const i=S.createIndex(),tags=["QST","quantum state tomography","quantum spectral theory"];
  i.update(1,meta("Quantum state tomography (QST)",tags));
  i.update(2,meta("QST (quantum state tomography)",tags));
  assert.equal(propose(i)[0].n,2);
  i.update(3,meta("quantum spectral theory (QST)",tags));
  assert.equal(propose(i).length,0);
  i.update(3,null);assert.equal(propose(i)[0].name,"QST");
  const j=S.createIndex();
  j.update(5,meta("XRD and XPS",["XRD","XPS","linear regression","logistic regression","P2","P3","SEM","TEM","Co","CO","Na","NA"]));
  assert.equal(propose(j).length,0);
  j.update(6,meta("structural equation modeling (SEM)",["扫描电镜","structural equation modeling"]));
  assert.ok(!propose(j).some(s=>s.name==="SEM"));
});
test("Recognize glossary acronyms and spelling variants. Preserve different facets with the same short name",()=>{
  const i=S.createIndex();
  i.update(1,meta("x",["X射线衍射","X-ray diffraction","XRD","tissue modelling","tissue modeling","catalytic process","catalyst"]));
  const rows=propose(i);
  assert.ok(rows.some(e=>e.name==="XRD"&&e.aliases.length===2));
  assert.equal(rows.filter(e=>e.reason==="spelling").length,1);
  i.update(2,meta("y",["其他/XRD"]));
  assert.ok(!propose(i).some(e=>e.name==="XRD"));
});
test("No resurrected stop terms, duplicate proposals, competing personal groups or overwritten names",()=>{
  const i=S.createIndex(),edits={hidden:["lattice oxygen"],groups:[{name:"自定义层状物",aliases:["layered oxide"]}]};
  const list=propose(i,["lattice oxygen","layered oxides","层状氧化物"],{edits});
  assert.equal(list.length,1);assert.equal(list[0].previous,"自定义层状物");
  assert.deepEqual([...list[0].aliases],["层状氧化物"]);
  edits.groups.push({name:"另一组",aliases:["层状氧化物"]});
  assert.equal(propose(i,["层状氧化物","layered oxide"],{edits}).length,0);
  edits.groups.pop();edits.groups[0].aliases.push("层状氧化物");
  assert.equal(propose(i,["层状氧化物","layered oxide"],{edits}).length,0);
});
test("Scale by indexing rather than comparing all label pairs, rank in bounded slices",()=>{
  const i=S.createIndex();
  for(let k=1;k<=1500;k++)i.update(k,meta("paper",["tag"+k]));
  i.update(1501,meta("paper",["光谱层析","spectral tomography"],"光谱层析（spectral tomography）"));
  const iterator=i.rank([],base());let steps=0,next;
  do{next=iterator.next();steps++;}while(!next.done);
  assert.ok(steps>35);assert.equal(next.value.length,1);
  assert.equal(next.value[0].name,"光谱层析");
});
test("Definition parsing handles a Chinese name, English name and matching initials",()=>{
  const defs=S.definitions(meta("原子力显微镜（Atomic force microscopy, AFM）"));
  assert.ok([...defs.values()].some(t=>t.third==="AFM"&&t.b==="Atomic force microscopy"));
  assert.ok([...defs.values()].some(t=>t.a==="原子力显微镜"&&t.b==="Atomic force microscopy"));
  assert.equal(S.definitions(meta("X-ray diffraction (XPS)")).size,0);
  const i=S.createIndex();
  i.update(1,meta("原子力显微镜（Atomic force microscopy, AFM）",["原子力显微镜","AFM"]));
  const list=propose(i);
  assert.equal(list.length,1);assert.equal(list[0].name,"AFM");assert.equal(list[0].reason,"triple");
  assert.deepEqual([...list[0].aliases],["原子力显微镜","Atomic force microscopy"]);
});
test("Bridge bilingual rule labels and multiple defined abbreviations in one decision with conservative support",()=>{
  const i=S.createIndex();
  i.update(1,meta("Sodium-ion batteries (SIBs) and Na-ion batteries (NIBs)"));
  i.update(2,meta("Sodium-ion batteries (SIBs)"));
  i.update(3,meta("Na ion batteries (NIBs)"));
  const list=propose(i,["SIBs","NIBs"]);
  assert.equal(list.length,1);const r=list[0];
  assert.equal(r.reason,"verified");assert.equal(r.n,2);assert.equal(r.name,"钠离子电池");
  for(const s of ["sodium-ion battery","Na-ion battery","NIBs","SIBs"])assert.ok(r.aliases.includes(s));
  i.update(4,meta("National inventory boards (NIBs)"));
  const next=propose(i,["SIBs","NIBs"])[0];
  assert.equal(next.name,"钠离子电池");assert.ok(next.aliases.includes("SIBs"));assert.ok(!next.aliases.includes("NIBs"));
});
