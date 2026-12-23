// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const load=k=>fs.readFileSync(path.join(__dirname,"../src",k+".js"),"utf8");
const code=["compat","rules","core","vocabulary","facets","adaptive","personal","synonyms","learning","editor","display","inline"].map(load).join("\n");
const {FT,FT_PACKS,FTInline,FTVocab,FT_BATTERY_021,FT_PREVIOUS}=vm.runInNewContext(code+"\n;({FT,FT_PACKS,FTInline,FTVocab,FT_BATTERY_021,FT_PREVIOUS})");
const rules=FT.compile(FTVocab.combine(FT_PACKS.general,FT_PACKS.battery));
const known=new Set(rules.map(r=>r.tag));
function badges(title,tags=[],abstract=""){
 const meta={title,abstract,tags};
 return FTInline.labels(tags,FT.propose(meta,rules),known);
}
test("narrow list shows the two strongest title cues",()=>{
 for(const [title,expected] of [
   ["The stability of P2-layered sodium oxides in ambient atmospheres","P2 空气稳定性"],
   ["The synergy of dis-/ordering in P2-type cathodes","P2 有序无序协同"],
   ["Improving the cycling stability of Li-rich manganese oxide","循环稳定性 富锂锰基"],
   ["Li substitution in P2-type sodium layered oxides for sodium-ion batteries","P2 Li取代"],
   ["Droplet-like Na/vacancy ordering in ultrahigh-Na-content P2-type oxide","P2 液滴有序"]
 ])assert.equal(badges(title).slice(0,2).map(x=>x.label).join(" "),expected);
});
test("saved tags take precedence without duplication or modification",()=>{
 const tags=["my label","结构/P2","read/later"];
 const rows=badges("P2-type sodium layered oxides",tags);
 assert.equal(rows.filter(x=>x.label==="P2").length,1);
 assert.ok(rows.every(r=>r.source==="saved"));
 assert.deepEqual(tags,["my label","结构/P2","read/later"]);
 assert.doesNotMatch(FTInline.text(rows),/◇/);
 assert.ok(rows.some(r=>r.label==="read/later"));
});
test("explicit element exclusions override mentions in the abstract, never saved tags",()=>{
 for(const title of ["Co-Ni-free P2 layered cathodes","Co- and Ni-free P2/O3","Li/Ni/Co-free O3/P2","无钴镍 P2正极","Nickel-free material"]){
   const rows=badges(title,[],"A comparison with nickel, Li and Mn");
   assert.ok(!rows.some(r=>r.tag==="元素/Ni"),title);
   if(title.includes("Li/Ni"))assert.ok(!rows.some(r=>r.tag==="元素/Li"));
   assert.ok(rows.some(r=>r.tag==="元素/Mn"));
 }
 assert.ok(badges("Ni-doped Co-free cathodes").some(r=>r.tag==="元素/Ni"));
 assert.ok(badges("Co-Ni-free P2 layered cathodes").some(r=>r.tag==="策略/无钴镍"));
 assert.ok(badges("Co-Ni-free P2",["元素/Ni"]).some(r=>r.source==="saved"));
 assert.equal(FT.validateModel('[{"tag":"元素/Ni","quote":"Co-Ni-free"}]',{title:"Co-Ni-free",abstract:"",tags:[]},rules).length,0);
});
test("combined phase does not crowd the second label",()=>{
 const rows=badges("High Na-content P2 and P2-O3 layered oxide cathodes");
 assert.equal(rows[0].label,"P2-O3");
 assert.equal(rows[1].label,"高钠");
 assert.ok(rows.some(r=>r.label==="O3"));
});
test("preview origin, collisions, unchecked hits and unknown metadata",()=>{
 const r=badges("P2",[],"O3 and neutron diffraction");
 assert.equal(r[0].source,"title");assert.equal(r[1].source,"abstract");
 assert.match(FTInline.text(r),/^◇ P2/);
 const c=FTInline.labels(["方法/ABC","主题/ABC"],[{tag:"skip",picked:false}],new Set(["方法/ABC","主题/ABC"]));
 assert.equal(c.length,2);assert.equal(new Set(c.map(x=>x.label)).size,2);
 assert.equal(FTInline.text(badges("")),"");
});
test("preset upgrades in memory only and user vocabulary stays intact",()=>{
 const raw=FTVocab.combine(FT_PREVIOUS.general,FT_BATTERY_021);
 const last=FTVocab.combine(FT_PREVIOUS.general,FT_PREVIOUS.battery);
 for(const [v,want] of [[raw,true],[last,true],[raw+"\n# my change",false],["Topic/My field = abc",false]]){
   const Zotero={locale:"zh-CN",Prefs:{get:k=>k==="facettags.rules"?v:undefined}};
   const app=vm.runInNewContext(code+"\n"+load("host")+"\n;FTApp",{Zotero});
   assert.equal(app.getVocab().includes("指标/SOH"),want);
   if(want)assert.ok(app.getVocab().includes("方法/LLM"));
   if(!want)assert.equal(app.getVocab(),v);
 }
});
test("recognised names remain short and work in both directions",()=>{
 const index=FTVocab.buildLookup(rules);
 for(const title of ["LLM-driven search","Large language models","大语言模型辅助科研"]){
   const meta={title,tags:[],abstract:""},r={meta,hits:FT.propose(meta,rules)};
   assert.equal(badges(title)[0].label,"LLM");
   for(const q of ["LLM","大语言模型","large language model"])assert.ok(FTVocab.search(r,FTVocab.query(q),index),q);
 }
 assert.equal(badges("LLM",["方法/大语言模型"]).length,1);
 assert.equal(badges("LLM",["方法/大语言模型"])[0].source,"saved");
 assert.ok(FT.propose({title:"large language model",tags:[]},FT.compile(FT_PACKS.english)).some(r=>r.tag==="Method/LLM"));
});
test("single-concept tags stay independent and do not invent a second topic",()=>{
 const terms=s=>badges(s).map(x=>x.label).join("|");
 assert.equal(terms("Layer gliding"),"层滑移");
 assert.equal(terms("Phase transitions"),"相变");
 assert.match(terms("Phase transition and interlayer slipping"),/相变/);
 assert.match(terms("Phase transition and interlayer slipping"),/层滑移/);
 assert.equal(terms("State of health"),"SOH");
 assert.equal(terms("remaining useful life"),"RUL");
 const estimate=terms("Physics-informed neural network for co-estimation of state of health, remaining useful life");
 assert.equal(estimate,"SOH|RUL|PINN");
 assert.equal(badges("Multimodal learning for SOH and RUL prediction").slice(0,2).map(r=>r.label).join(" "),"SOH RUL");
 assert.equal(terms("Oxygen redox"),"氧氧化还原");
 assert.equal(terms("Microcracks"),"开裂");
 assert.equal(terms("Voltage decay"),"电压衰减");
 assert.equal(terms("Ultrahigh-Na-content P2 oxide with droplet-like Na/vacancy ordering"),"P2|液滴有序|高钠");
});
test("techniques, measurement modes and acronyms keep their identities",()=>{
 const terms=s=>badges(s).map(x=>x.label).join("|");
 assert.equal(terms("operando X-ray diffraction"),"XRD|operando");
 assert.equal(terms("in situ XRD"),"XRD|原位");
 assert.equal(terms("原位XRD"),"XRD|原位");
 assert.equal(terms("neutron diffraction"),"ND");
 assert.equal(terms("powder neutron diffraction"),"NPD");
 assert.equal(terms("STEM"),"STEM");
 assert.equal(terms("scanning transmission electron microscopy"),"STEM");
 assert.equal(terms("X-ray photoelectron spectroscopy"),"XPS");
 assert.equal(terms("ICP-MS"),"ICP-MS");
 assert.equal(terms("Nd oxide"),"");
 const index=FTVocab.buildLookup(rules);
 for(const [q,title] of [["TEM","energy systems"],["SEM","assembly"],["LLM","allmetadata"]])
   assert.ok(!FTVocab.search({meta:{title,tags:[]},hits:[]},FTVocab.query(q),index));
});
test("native info and list read the same preview, honour removals and never save",()=>{
 const prefs=new Map([["facettags.rules",FTVocab.combine(FT_PACKS.general,FT_PACKS.battery)]]);
 const columns=new Map();
 let row,observer,write=0;
 const Zotero={locale:"zh-CN",getMainWindows:()=>[],Libraries:{userLibraryID:1},Prefs:{get:k=>prefs.get(k)},
   ItemTreeManager:{registerColumn:o=>{columns.set(o.dataKey,o);return o.dataKey;},unregisterColumn:k=>columns.delete(k)},
   ItemPaneManager:{registerInfoRow:o=>{row=o;return "row";},refreshInfoRow(){},unregisterInfoRow(){row=null;}},
   MenuManager:{registerMenu:()=>true,unregisterMenu(){}},
   Notifier:{registerObserver:o=>{observer=o;return 1;},unregisterObserver(){observer=null;}},
   logError:e=>{throw e;}};
 const app=vm.runInNewContext(code+"\n"+load("host")+"\n;FTApp",{Zotero});app.start("test");
 const item={libraryID:1,key:"abc",getField:k=>k==="title"?"P2": "",getTags:()=>[],isEditable:()=>true,isRegularItem:()=>true,saveTx(){write++;}};
 assert.equal(row.position,"start");assert.equal(row.editable,false);
 const list=columns.get("inlineTags");
 assert.equal(list.dataProvider(item),"◇ P2");
 assert.equal(row.onGetData({item}),list.dataProvider(item));
 item.getTags=()=>[{tag:"结构/P2"}];observer.notify("add","item-tag",[1]);
 assert.equal(row.onGetData({item}),"P2");
 item.getTags=()=>[];prefs.set("facettags.assigned.abc",'["结构/P2"]');observer.notify("remove","item-tag",[1]);
 assert.equal(list.dataProvider(item),"");
 assert.equal(list.dataProvider({...item,libraryID:5}),"");
 assert.equal(list.dataProvider({...item,isRegularItem:()=>false}),"");
 assert.equal(write,0);app.stop();assert.equal(row,null);assert.equal(columns.size,0);assert.equal(observer,null);
});
