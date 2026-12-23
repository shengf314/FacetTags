// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=["compat","core","facets","adaptive","vocabulary","inline"].map(name=>
  fs.readFileSync(path.join(__dirname,"../src",name+".js"),"utf8")).join("\n");
const {A,F,I,V}=vm.runInNewContext(source+"\n;({A:FTAdaptive,F:FTFacets,I:FTInline,V:FTVocab})");
const paper=(title,tags=[],abstract="")=>({title,tags,abstract});
function rank(index){
  const it=index.rank(new Set());
  for(;;){const r=it.next();if(r.done)return Array.from(r.value);}
}
function learn(titles){
  const index=A.createIndex();
  titles.forEach((t,i)=>index.update(i,paper(t)));
  return index;
}
function display(m){
  const hits=[];
  F.supplement(m,hits,F.collect(m,A.valid),()=>false);
  return Array.from(I.labels(m.tags,hits,new Set()));
}
test("A new paper with status tags still receives scientific cues without writing back",()=>{
  const m=paper("NASICON solid electrolyte with high ionic conductivity and grain boundaries",["/done","Energy","Batteries"]);
  const rows=display(m);
  assert.deepEqual(m.tags,["/done","Energy","Batteries"]);
  const roles=new Set(rows.slice(0,4).map(r=>r.role));
  assert.ok(roles.has("metric")&&roles.has("structure")&&roles.has("subject"));
  assert.ok(rows.findIndex(r=>r.tag==="/done")>=4);
  assert.ok(rows.filter(r=>r.source!=="saved").every(r=>r.local));
  assert.ok(!display(paper(m.title)).some(r=>r.tag==="/done"));
  for(const tag of ["/done","/unread","/reading","Energy","Batteries","done"]){
    assert.equal(A.extract(paper("",[tag])).size,0);
  }
});
test("Do not synthesize slash tags from bibliographic text or mislabel regular tags as imported",()=>{
  assert.ok(!display(paper("When analysis is done",[],"The work is done")).some(r=>r.tag==="/done"));
  const rows=I.labels(["/done","ionic conductivity"],[],new Set(),null,"01");
  assert.equal(rows[0].nativeAutomatic,true);
  assert.equal(rows[1].role,"status");
  assert.equal(rows[1].nativeAutomatic,false);
});
test("Distinguish two libraries with the same unknown term and re-evaluate on corrections",()=>{
  const one=learn(["Experiments using QXRT","Assessment via QXRT"]);
  const two=learn(["Levels of QXRT","Measuring QXRT"]);
  const get=index=>rank(index).find(t=>t.word==="QXRT")?.role;
  assert.equal(get(one),"method");assert.equal(get(two),"metric");
  one.update(0,paper("Measuring QXRT"));assert.equal(get(one),undefined);
  one.update(1,paper("Levels of QXRT"));assert.equal(get(one),"metric");
  one.update(1,null);assert.equal(rank(one).length,0);
});
test("Recognize measurements, bilingual methods and complete chemical formulas without concatenating fragments",()=>{
  for(const [title,term] of [
    ["Na 3 Zr 2 Si 2 PO 12 solid electrolytes","Na3Zr2Si2PO12"],
    ["Sintering Na₃Zr₂Si₂PO₁₂","Na3Zr2Si2PO12"],
    ["Doping in Na<sub>3</sub>Zr<sub>2</sub>Si<sub>2</sub>PO<sub>12</sub>","Na3Zr2Si2PO12"]
  ])assert.ok(display(paper(title)).some(x=>x.tag===term&&x.role==="structure"));
  const m=paper("Fe1 Ni1 Na2",[],"SUMMARY1");
  assert.ok(!display(m).some(x=>/Fe1Ni1|SUMMARY/.test(x.tag)));
  const labels=display(paper("利用遥感分析城市热岛与地表温度的关系"));
  assert.ok(labels.some(r=>r.role==="metric")&&labels.some(r=>r.role==="method"));
  assert.equal(F.role("machine learning"),"method");
  assert.equal(F.role("confocal microscopy"),"method");
});
test("A recurring unfamiliar phrase is eligible as a theme, never automatic filing",()=>{
  const index=learn(["Evidence for amber prism","A study of amber prism","Observations of amber prism"]);
  const terms=rank(index);
  const phrase=terms.find(t=>t.word==="amber prism");
  assert.equal(phrase.role,"theme");
  const hits=A.matcher(terms)(paper("amber prism"),()=>false);
  const base={name:"",options:[],chosen:false,ambiguous:false};
  const classification=F.suggest(base,hits);
  assert.equal(classification.name,"amber prism");
  assert.deepEqual(Array.from(V.plan({classification},false,true)),[]);
  const known={...base,name:"My category",chosen:true};
  assert.equal(F.suggest(known,hits),known);
  assert.equal(F.suggest(base,hits.map(h=>({...h,field:"abstract"}))),base);
});
test("Respect user vocabulary and per-paper stops on first import, deduplicate nested terms",()=>{
  const m=paper("NASICON solid electrolytes with ionic conductivity",["Solid Electrolyte"],"ion conductivity");
  const hits=[];
  F.supplement(m,hits,F.collect(m,A.valid),p=>p.word==="NASICON");
  assert.deepEqual(hits.map(h=>h.tag),["ionic conductivity"]);
  assert.ok(!hits.some(h=>h.tag==="NASICON"));
  assert.equal(A.capacity(12),128);assert.equal(A.capacity(90000),768);
  assert.equal(A.validate([{word:"/done",n:99}]).length,0);
  assert.equal(A.validate([{word:"QXRT",role:"unknown",n:4}])[0].role,undefined);
});
test("Known abbreviations stay consistent across import order and old caches without changing saved spellings",()=>{
  const forms=["NaSICON","NASICON","nasicon"];
  const cached=A.validate([{word:"NaSICON",n:3,exact:true,role:"structure"}]);
  for(const entries of [cached,rank(learn(forms)),rank(learn(forms.slice().reverse()))]){
    const match=A.matcher(entries);
    for(const word of forms){
      const [hit]=match(paper(word),()=>false);
      assert.equal(hit.tag,"NASICON");
      assert.equal(hit.support,3);
    }
    assert.equal(match(paper("NASICON",["NaSICON"]),()=>false).length,0);
  }
  assert.equal(display(paper("NASICON",["NaSICON"]))[0].tag,"NaSICON");
  const formula=A.validate([{word:"LiFePO4",n:3,exact:true}]);
  assert.equal(A.matcher(formula)(paper("lifepo4"),()=>false).length,0);
});
test("Repeated user vocabulary votes are counted per paper and not learned from workflow markers",()=>{
  const index=A.createIndex();
  for(let i=0;i<3;i++)index.update(i,paper("",["方法/QXRT","QXRT","/done","/unread"]));
  const terms=rank(index);assert.equal(terms.length,1);assert.equal(terms[0].n,3);
  assert.equal(terms[0].role,"method");
});
