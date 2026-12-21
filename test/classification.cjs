// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const sources=["rules","core","vocabulary"].map(k=>fs.readFileSync(path.join(__dirname,"../src/",k+".js"),"utf8")).join("\n");
const {FT,FT_PACKS,V}=vm.runInNewContext(sources+"\n;({FT,FT_PACKS,V:FTVocab})",{URL});
const txt=V.combine(FT_PACKS.general,FT_PACKS.battery);
const rules=FT.compile(txt),lookup=V.buildLookup(rules);
const make=(title,abstract="",tags=[])=>{
  let meta={title,abstract,tags};
  return {meta,hits:FT.propose(meta,rules),classification:V.classify(meta,rules),citation:"Jin 2026 10.1234/test"};
};
test("cross-language lookup and chemical boundaries",()=>{
 const r=make("Droplet-like Na/vacancy ordering enables ultrahigh-Na-content P2-type oxide cathodes");
 for(const q of ["高钠 液滴","富钠P2","Jin 2026","液滴状 P2","https://doi.org/10.1234/test","钠基层状氧化物"])assert.ok(V.search(r,V.query(q),lookup),q);
 assert.ok(!V.search(make("P20 compounds with Na[Fe0.5Mn0.5]O2"),V.query("O2"),lookup));
 assert.ok(!V.search(make("Sn-based materials"),V.query("Sb"),lookup));
});
test("real primary and topic paths",()=>{
 const r=make("P2-type layered oxide with oxygen redox and interlayer slipping");
 assert.equal(r.classification.name,"钠基层状氧化物");
 assert.equal(V.plan(r,true).length,3);
 assert.equal(V.plan(r,false).length,1);
 assert.ok(!r.hits.some(x=>x.tag.startsWith("分类/")));
});
test("ambiguous or weak results require manual review",()=>{
 const rules=FT.compile("Category/Foo = abc\nCategory/Bar = def");
 for(const title of ["abc def","no match"]){
   const c=V.classify({title,tags:[],abstract:""},rules);
   assert.equal(c.chosen,false);
 }
 assert.equal(V.classify({title:"study",abstract:"abc",tags:[]},rules).chosen,false);
});
test("existing synonyms are not renamed or ambiguously assigned",()=>{
 const tags=["NPD","Unrelated","方法/未知"],c=V.changes(tags,V.aliases(rules));
 assert.equal(c.length,1);assert.equal(c[0].to,"表征/NPD");assert.equal(tags.length,3);
 assert.equal(V.changes(["abc"],V.aliases(FT.compile("方法/A = abc\n方法/B = abc"))).length,0);
});
test("portable vocabulary data only and alias merge",()=>{
 assert.equal(V.unpack(V.pack(txt)),txt);
 assert.throws(()=>V.unpack('{"format":"FacetTags","version":7,"rules":"abc"}'));
 assert.throws(()=>V.unpack('{"format":"FacetTags","version":1,"rules":"abc"}'));
 const joined=V.combine("Method/NPD = neutron diffraction","Method/NPD = neutron powder diffraction");
 assert.equal(FT.compile(joined).length,1);assert.ok(joined.includes("neutron powder diffraction"));
});
test("facet intersection and saved-only filtering",()=>{
 const rows=[make("Sn/Sb doping for P2 cathodes"),make("O3 oxides","",["元素/Sb"])];
 assert.equal(V.facets(rows,["元素/Sb","结构/P2"],false).match.length,1);
 assert.equal(V.facets(rows,["元素/Sb","结构/P2"],true).match.length,0);
 assert.equal(V.facets(rows,["元素/Sb"],true).match.length,1);
});
test("category names never sent as proposed tags",()=>{
 assert.doesNotMatch(FT.body(make("Example").meta,rules,"test").messages[1].content,/分类\//);
});
