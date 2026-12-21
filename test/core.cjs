// SPDX-License-Identifier: MPL-2.0
// Node >=18. No network, API key or Zotero profile used.
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"../src/",f+".js"),"utf8");
const {FT,FT_PACKS}=vm.runInNewContext(read("rules")+"\n"+read("core")+"\n;({FT,FT_PACKS})",{URL});
const rules=FT.compile(FT_PACKS.general+"\n"+FT_PACKS.battery);
const meta=(title,abstract="",tags=[])=>({title,abstract,tags});
function tags(...args){return Array.from(FT.propose(meta(...args),rules),r=>r.tag);}
test("cross-domain rules",()=>{
  for(const k of ["general","english","battery"])assert.ok(FT.compile(FT_PACKS[k]).length>20);
  for(const k of ["health","social"])assert.ok(FT.compile(FT_PACKS[k]).length>=8);
  const found=tags("Systematic review of Bayesian optimisation and machine learning");
  assert.ok(found.includes("类型/系统综述")&&found.includes("方法/贝叶斯优化"));
  assert.ok(!found.includes("类型/综述"));
});
test("NFKC and boundary matching",()=>{
  const found=tags("P₂–O₃ studies of Sn/Sb substitution using neutron powder diffraction");
  for(const t of ["结构/P2","结构/O3","结构/P2-O3","元素/Sn","元素/Sb","表征/NPD"])assert.ok(found.includes(t),t);
  const avoid=tags("Snapshots of Naₓ[Fe₁/₂Mn₁/₂]O₂ with trapped molecular O2 and P20");
  assert.ok(!avoid.some(t=>["结构/O2","结构/P2","元素/Sn"].includes(t)));
});
test("title-only and excluded aliases",()=>{
  const r=FT.compile("Topic/Field = ~ | +sample | !exclude");
  assert.equal(FT.propose(meta("Field", "sample"),r).length,0);
  assert.equal(FT.propose(meta("sample", "exclude"),r).length,0);
  assert.equal(FT.propose(meta("sample"),r).length,1);
});
test("duplicates, empty input and invalid paths",()=>{
  for(const s of ["A/B\nA/b","A/B/C","none",""])assert.throws(()=>FT.compile(s));
  assert.equal(tags("NPD","Neutron powder diffraction",["表征/NPD"]).length,0);
  assert.equal(tags("Neutron diffraction","",["表征/中子衍射"]).length,0);
  assert.equal(tags("").length,0);
});
test("no guessed tags",()=>{
  assert.ok(!tags("Constraining interlayer slipping in P2-type layered oxides with oxygen redox").includes("元素/Sb"));
  assert.ok(tags("P2","Sb substitution").includes("元素/Sb"));
});
test("count documents, not mentions",()=>{
  const docs=[meta("quantum control quantum control"),meta("quantum control of molecules")];
  assert.ok(FT.discover(docs).some(x=>x.word==="quantum control"&&x.count===2));
  assert.equal(FT.discover(docs.slice(0,1)).length,0);
});
test("selection caps",()=>{
  const r=FT.compile(Array.from({length:15},(_,i)=>(i<4?"Topic":"Method")+"/"+i+" = x").join("\n"));
  const hits=FT.propose(meta("x"),r);
  assert.equal(hits.filter(x=>x.picked&&x.topic).length,2);
  assert.equal(hits.filter(x=>x.picked&&!x.topic).length,8);
});
test("loopback and cloud separation",()=>{
  assert.equal(FT.endpoint("http://127.0.0.1:11434/v1/","local"),"http://127.0.0.1:11434/v1/chat/completions");
  assert.equal(FT.endpoint("https://api.openai.com/v1","cloud"),"https://api.openai.com/v1/chat/completions");
  for(const [url,mode] of [["http://localhost.example/v1","local"],["https://example.org","local"],["http://example.org","cloud"],["https://a:b@example.org","cloud"],["file:///tmp/","local"]])assert.throws(()=>FT.endpoint(url,mode));
});
test("model payload and quote validation",()=>{
  const m=meta("Cohort study","A longitudinal study",["tag-private"]);
  const body=FT.body({...m,pdf:"private-pdf",authors:"private-authors"},rules,"mock");
  assert.doesNotMatch(JSON.stringify(body),/private/);
  const answers=[{tag:"方法/队列研究",quote:"Cohort study"},{tag:"方法/虚构",quote:"Cohort study"},{tag:"方法/访谈",quote:"not present"}];
  const clean=FT.validateModel(JSON.stringify(answers),m,rules);
  assert.equal(clean.length,1);assert.equal(clean[0].picked,false);
});
