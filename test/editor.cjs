// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=["compat","rules","core","vocabulary","facets","adaptive","personal","synonyms","learning","editor","display","inline","host"].map(n=>
  fs.readFileSync(path.join(__dirname,"../src",n+".js"),"utf8")).join("\n");
function setup(onLearn){
  let info,notify;
  const data=new Map(),items=[],columns=new Map(),errors=[];
  const Zotero={locale:"zh-CN",getMainWindows:()=>[],Libraries:{userLibraryID:1},
    Prefs:{get:k=>data.get(k),set:(k,v)=>data.set(k,v)},
    ItemTreeManager:{registerColumn(o){columns.set(o.dataKey,o);return o.dataKey;},unregisterColumn(){},refreshColumns(){}},
    ItemPaneManager:{registerInfoRow(o){info=o;return "row";},refreshInfoRow(){},unregisterInfoRow(){}},
    MenuManager:{registerMenu:()=>true,unregisterMenu(){}},
    Notifier:{registerObserver(o){notify=o;return 1;},unregisterObserver(){}},
    Items:{getAsync:async id=>items[id],get:id=>items[id]},logError:e=>errors.push(e)};
  const {app,editor,rules,inline,learning,query}=vm.runInNewContext(code+"\n;({query:FTVocab.query,learning:FTLearning,app:FTApp,editor:FTEditor,inline:FTInline,rules:FTVocab.combine(FT_PACKS.general,FT_PACKS.battery)})",{Zotero});
  if(onLearn){
    Zotero.getMainWindow=()=>({});
    Zotero.Items.getAll=async(...args)=>{assert.deepEqual(args,[1,true,false,true]);return items.map(x=>x.id);};
    learning.create=onLearn;
  }
  data.set("facettags.rules",rules);
  function item(title,tags=[]){
    const id=items.length;
    const x={libraryID:1,id,key:"K"+id,title,tags,writes:0,isEditable:()=>true,isRegularItem:()=>true,
      getField(k){return k==="title"?this.title:k==="abstractNote"?this.abstract||"":"";},getTags(){return this.tags;},
      hasTag(t){return this.tags.some(x=>x.tag===t);},
      getTagType(t){return this.tags.find(x=>x.tag===t)?.type||0;},
      removeTag(tag){const n=this.tags.length;this.tags=this.tags.filter(t=>t.tag!==tag);return this.tags.length!==n;},
      addTag(tag,type){this.tags.push({tag,type});return true;},
      replaceTag(old,tag){const i=this.tags.findIndex(t=>t.tag===old);if(i<0)return false;this.tags[i]={tag,type:0};return true;},
      setTags(a){this.tags=a;},
      async saveTx(){if(this.fail)throw Error("failed");this.writes++;notify.notify("modify","item",[id]);}};
    items.push(x);notify.notify("add","item",[id]);return x;
  }
  app.start("test");
  const read=x=>info.onGetData({item:x});
  return {app,editor,item,read,data,columns,errors,notify,inline,query};
}
test("display changes refresh cached rows without saving items or undoing a dismissal",async()=>{
  const {app,item,read,columns,data,errors}=setup();
  const labels=["Zebra","Pick","Study"].map(tag=>({tag,type:0}));
  const paper=item("XRD",labels),other=item("XRD");
  const col=columns.get("inlineTags");
  assert.match(read(paper),/XRD/);
  const repeated=read(other);
  const {display}=app;
  display.pin("表征/XRD");
  display.setLimit(1);
  display.colorize("表征/XRD","#aa11cc");
  assert.match(read(paper),/^◇ XRD/);
  assert.equal(col.dataProvider(paper),read(paper));
  assert.match(read(paper),/Zebra/);
  assert.equal(paper.writes,0);assert.equal(other.writes,0);
  assert.equal(await app.dismiss(paper,"表征/XRD"),true);
  assert.doesNotMatch(read(paper),/XRD/);
  assert.equal(read(other),repeated);
  assert.equal(paper.writes,0);
  assert.deepEqual(paper.tags,labels);
  assert.ok(data.has("facettags.dismissed."+paper.key));
  assert.deepEqual(errors,[]);app.stop();
});
test("Selection priority is built in, persists an opt-out and is independent of vocabulary and writes",()=>{
  const {app,data}=setup();
  assert.equal(data.has("facettags.fastSelection"),false);
  assert.equal(app.option("fastSelection"),true);
  assert.equal(app.option("auto"),false);assert.equal(app.option("filing"),false);
  app.setOption("fastSelection",false);
  app.saveRules("Method/Survey = survey",false,false,true,false);
  app.stop();app.start("test");
  assert.equal(app.option("fastSelection"),false);
  app.setOption("fastSelection",true);
  assert.equal(app.option("preview"),false);
  assert.equal(app.option("fastSelection"),true);app.stop();
});
test("Reader attachment changes skip paper refresh, mixed batches and tab switches still update",()=>{
  const {app,item,notify,inline}=setup();
  const paper=item("XRD"),child=item("pdf");child.isRegularItem=()=>false;
  let fresh=0,tabs=0;
  inline.changed=()=>fresh++;inline.tabSelected=()=>tabs++;
  notify.notify("modify","item",[child.id]);
  notify.notify("add","item-tag",[child.id+"-42"]);
  notify.notify("select","tab",["reader"]);
  assert.equal(fresh,0);assert.equal(tabs,1);
  notify.notify("modify","item",[child.id,paper.id]);
  assert.equal(fresh,1);app.stop();
});
test("Display suggestions without writes, including a later abstract, and persist title matches only",async()=>{
  const {app,item,read,columns,data}=setup();
  app.setOption("preview",true);
  const p=item("P2 cathode");
  assert.match(read(p),/◇ P2/);
  p.abstract="XRD";assert.match(columns.get("inlineTags").dataProvider(p),/◇ XRD/);
  assert.equal(p.writes,0);
  app.setOption("auto",true);
  await app.write([app.snapshot(p)],true);
  assert.equal(p.hasTag("结构/P2"),true);assert.equal(p.hasTag("表征/XRD"),false);
  app.setOption("preview",false);
  assert.equal(read(p),"P2");
  assert.equal(data.get("facettags.auto"),true);
  app.setOption("preview",true);assert.match(read(p),/◇ XRD/);app.stop();
});
test("Dismissal is per paper, survives refresh, new evidence and restart and cannot be undone by queued writes",async()=>{
  const {app,item,read,data,columns}=setup();
  const a=item("P2 and XRD"),b=item("P2 and XRD");
  const prior=app.snapshot(a);
  assert.equal(await app.dismiss(a,"结构/P2"),true);
  assert.doesNotMatch(read(a),/P2/);assert.match(read(a),/XRD/);assert.match(read(b),/P2/);
  assert.equal(read(a),columns.get("inlineTags").dataProvider(a));
  assert.equal(a.writes,0);assert.equal(await app.dismiss(a,"结构/P2"),false);
  data.set("facettags.auto",true);
  await app.write([prior],true);
  assert.equal(a.hasTag("结构/P2"),false);assert.ok(a.hasTag("表征/XRD"));
  app.stop();app.start("test");a.title="Revised";a.abstract="P2 was investigated";
  assert.doesNotMatch(read(a),/P2/);assert.match(read(b),/P2/);
  assert.ok(!app.snapshot(a).hits.some(h=>h.tag==="结构/P2"));
  await app.beginEdit(a).save("P2");
  assert.ok(a.hasTag("结构/P2"));assert.equal(await app.dismiss(a,"结构/P2"),false);
});
test("A rejected short title clue stays hidden if it is later added to the vocabulary",async()=>{
  const {app,item,read}=setup(),a=item("Building DICOM archives");
  assert.match(read(a),/DICOM/);
  await app.dismiss(a,"DICOM");assert.equal(read(a),"暂无标签");
  app.saveRules("方法/DICOM = DICOM",false);
  assert.equal(read(a),"暂无标签");assert.equal(app.snapshot(a).hits.length,0);
  assert.match(read(item(a.title)),/DICOM/);
});
test("Qualified names are isolated and an alias cannot reintroduce the same suggestion",async()=>{
  const {app,item,read}=setup();
  app.saveRules("方法/Alpha = Alpha\n主题/Alpha = Alpha",false);
  const a=item("Alpha");
  assert.equal(await app.dismiss(a,"方法/Alpha"),true);
  assert.equal(read(a),"◇ Alpha");assert.equal(app.snapshot(a).hits[0].tag,"主题/Alpha");
  const b=item("Alpha");
  await app.dismiss(b,"方法/Alpha");
  b.tags=[{tag:"Alpha",type:0}];
  app.saveRules("方法/Alpha = Alpha | ALP",false);
  b.title="ALP";assert.equal(app.snapshot(b).hits.length,0);
});
test("Only proven automatic writes can be removed. Confirmed, imported, read-only and manual tags stay intact",async()=>{
  const {app,item,read,data}=setup();
  const a=item("P2",[{tag:"published",type:1},{tag:"mine",type:0}]);
  const b=item("P2"),c=item("P2"),d=item("P2");
  data.set("facettags.auto",true);
  await app.write([app.snapshot(a)],true);assert.ok(a.hasTag("结构/P2"));
  assert.equal(await app.dismiss(a,"published"),false);
  assert.equal(await app.dismiss(a,"mine"),false);
  assert.equal(await app.dismiss(a,"结构/P2"),true);
  assert.doesNotMatch(read(a),/P2/);assert.deepEqual(a.tags.map(t=>t.tag),["published","mine"]);
  await app.write([app.snapshot(b)],true);
  await app.beginEdit(b,"结构/P2").save("P2");
  assert.equal(await app.dismiss(b,"结构/P2"),false);assert.ok(b.hasTag("结构/P2"));
  c.isEditable=()=>false;assert.equal(await app.dismiss(c,"结构/P2"),false);
  d.libraryID=7;assert.equal(await app.dismiss(d,"结构/P2"),false);
});
test("Native save failure rolls back a removal and external manual re-add loses automatic status",async()=>{
  const {app,item,data,notify}=setup(),a=item("P2");
  data.set("facettags.auto",true);await app.write([app.snapshot(a)],true);
  a.fail=true;
  await assert.rejects(app.dismiss(a,"结构/P2"),/failed/);
  assert.ok(a.hasTag("结构/P2"));assert.ok(!data.has("facettags.dismissed."+a.key));
  a.removeTag("结构/P2");
  notify.notify("remove","item-tag",["0-123"],{"0-123":{tag:"结构/P2"}});
  a.addTag("结构/P2",0);
  assert.equal(await app.dismiss(a,"结构/P2"),false);
});
test("New paper is previewed offline. Replacing a suggestion affects one item and stays corrected across restarts",async()=>{
  const {item,app,read,columns,data}=setup(),a=item("P2 cathode"),b=item("P2 cathode");
  assert.match(read(a),/◇ P2/);assert.equal(a.writes,0);
  const edit=app.beginEdit(a,"结构/P2");
  assert.equal(edit.label,"P2");await edit.save("我关注的相变");
  assert.deepEqual(a.tags,[{tag:"我关注的相变",type:0}]);assert.equal(a.writes,1);
  assert.match(read(a),/我关注的相变/);assert.doesNotMatch(read(a),/◇ P2/);
  assert.equal(read(a),columns.get("inlineTags").dataProvider(a));
  assert.match(read(b),/◇ P2/);assert.equal(b.writes,0);
  app.stop();app.start("test");a.title="P2 for another study";
  data.set("facettags.auto",true);
  await app.write([app.snapshot(a)],true);
  assert.doesNotMatch(read(a),/◇ P2/);assert.ok(!a.hasTag("结构/P2"));
});
test("Plus works on empty items. Known short names keep canonical keys, new user words are literal",async()=>{
  const {item,app,read}=setup(),a=item("");
  assert.equal(read(a),"暂无标签");
  await app.beginEdit(a).save(" XRD ");
  assert.equal(a.tags[0].tag,"表征/XRD");assert.equal(read(a),"XRD");
  await app.beginEdit(a).save("自定义核心词");
  await app.beginEdit(a,"表征/XRD").save("XPS");
  assert.deepEqual(a.tags.map(x=>x.tag),["表征/XPS","自定义核心词"]);
  await assert.rejects(app.beginEdit(a,"表征/XPS").save("自定义核心词"),/已经有/);
  await assert.rejects(app.beginEdit(a).save("x".repeat(256)),/255/);
  assert.equal(a.writes,3);
});
test("Explicit acceptance saves one suggestion, unrelated auto tags and other papers stay intact",async()=>{
  const {item,app,read}=setup(),a=item("P2",[{tag:"publisher",type:1}]),b=item("P2");
  await app.beginEdit(a,"结构/P2").save("P2");
  assert.ok(a.hasTag("结构/P2"));assert.doesNotMatch(read(a),/◇ P2/);
  await app.beginEdit(a,"结构/P2").save("我的标签");
  assert.equal(a.tags[0].type,1);assert.equal(a.tags[0].tag,"publisher");
  assert.doesNotMatch(read(a),/P2/);assert.match(read(b),/◇ P2/);
});
test("Notifications while saveTx is pending do not show old and new chips together",async()=>{
  const {item,app,read}=setup(),a=item("P2");
  let pending;
  a.saveTx=async()=>{pending=read(a);};
  await app.beginEdit(a,"结构/P2").save("人工确认");
  assert.equal(pending,"◇ P2");
  assert.equal(read(a),"人工确认");
});
test("Read-only, changed or failed items cannot leak partial changes",async()=>{
  const {item,app,read,data}=setup(),a=item("P2",[{tag:"old",type:1}]);
  const draft=app.beginEdit(a,"old");a.title="other";
  await assert.rejects(draft.save("new"),/已更改/);assert.equal(a.writes,0);
  a.fail=true;await assert.rejects(app.beginEdit(a,"old").save("new"),/failed/);
  assert.equal(read(a),"old");assert.equal(a.tags[0].type,1);assert.equal(data.has("facettags.assigned.K0"),false);
  a.libraryID=42;assert.equal(app.beginEdit(a),undefined);
});
test("No-match preview uses a short title clue only and respects preview settings",async()=>{
  const {item,app,read,editor,data}=setup();
  assert.equal(editor.clue("Structural study of the T#2-LixCoO2 phase"),"LixCoO2");
  assert.equal(editor.clue("研究生的深度阅读与时间管理"),"深度阅读");
  assert.equal(editor.clue("New study of the effects"),"");
  const a=item("Building DICOM archives");
  assert.equal(read(a),"◇ DICOM");assert.equal(app.snapshot(a).hits.length,0);
  await app.beginEdit(a,"DICOM").save("医学影像");
  assert.equal(read(a),"医学影像");assert.equal(a.writes,1);
  data.set("facettags.preview",false);assert.equal(read(item("Building DICOM archives")),"暂无标签");
});
test("Deferred clicks survive a badge redraw on the same paper but never follow a tab change",()=>{
  const {editor}=setup();
  let callback;
  const w={document:{},Zotero_Tabs:{selectedID:"a"},setTimeout:fn=>{callback=fn;return 1;},clearTimeout(){}};
  const item={},selected=[],box={item,isConnected:true,querySelectorAll:()=>[newChip]};
  const make=()=>({dataset:{ftTag:"NASICON"},isConnected:true,closest:()=>box});
  const old=make(),newChip=make();
  const e=editor.create(w,{select:chip=>selected.push(chip)});
  const click=chip=>e.click(chip,{type:"click",detail:1},item);
  click(old);old.isConnected=false;callback();
  assert.deepEqual(selected,[newChip]);
  click(newChip);w.Zotero_Tabs.selectedID="b";callback();
  assert.equal(selected.length,1);
  click(old);newChip.dataset.ftTag="Other";callback();
  assert.equal(selected.length,1);
  e.dispose();
});
test("A single Info click filters once, while double click and F2 edit without filtering",()=>{
  const {editor}=setup();
  const calls=[],item={},box={item},chip={dataset:{ftTag:"P2"},isConnected:true,closest:()=>box};
  let callback;
  const w={document:{},setTimeout:fn=>{callback=fn;return 1;},clearTimeout:()=>{callback=null;}};
  const e=editor.create(w,{beginEdit:()=>{calls.push("edit");},select:()=>calls.push("filter")});
  const click=()=>e.click(chip,{type:"click",detail:1},item);
  click();callback();click();e.click(chip,{type:"click",detail:2},item);
  assert.equal(callback,null);e.click(chip,{type:"keydown",key:"F2"},item);
  click();box.item={};callback();
  assert.deepEqual(calls,["filter","edit","edit"]);e.dispose();
});
test("Adaptive suggestions update earlier rows, filter/search labels and settings without rewriting paper metadata",async()=>{
  let feed;
  const {app,read,item,columns,data}=setup(f=>{feed=f;return {stop(){},enqueue(){},status(){return {};}};});
  const a=item("LLM with QXRT"),b=item("QXRT",[{tag:"mine"}]);
  const list=columns.get("inlineTags");
  const rules=app.getVocab();
  assert.equal(app.option("adaptive"),true);
  assert.doesNotMatch(read(a),/QXRT/);
  assert.deepEqual(Array.from(await feed.ids()),[0,1]);
  b.libraryID=2;assert.equal(feed.read(b.id),null);b.libraryID=1;
  const terms=[{word:"QXRT",n:2,exact:true},{word:"LLM",n:10}];
  feed.commit(terms);
  assert.equal(app.learningStatus().terms.length,1);
  assert.equal(read(a),list.dataProvider(a));assert.match(read(a),/◇ QXRT/);
  assert.ok(app.badges(app.snapshot(a)).some(h=>h.tag==="QXRT"&&h.support===2));
  assert.equal(a.writes+b.writes,0);assert.equal(app.getVocab(),rules);
  app.setOption("preview",false);assert.doesNotMatch(read(a),/QXRT/);
  app.setOption("preview",true);app.stop();app.start("test");
  assert.match(read(a),/QXRT/);
  app.setOption("adaptive",false);assert.doesNotMatch(read(a),/QXRT/);
  app.stop();app.start("test");assert.equal(app.option("adaptive"),false);
  app.setOption("adaptive",true);assert.match(read(a),/QXRT/);
  data.set("facettags.auto",true);
  await app.write([app.snapshot(a)],true);
  assert.ok(a.hasTag("方法/LLM"));assert.ok(!a.hasTag("QXRT"));
  const prior=app.snapshot(b);feed.commit([]);
  await app.write([prior]);assert.equal(b.writes,0);
  feed.commit(terms);await app.write([app.snapshot(b)]);
  assert.ok(b.hasTag("QXRT")&&b.hasTag("mine"));app.stop();
});
test("Clue corrections, native renames, dismissals and removals persist when a term is learned or promoted",async()=>{
  let feed;
  const {app,read,item,notify}=setup(f=>{feed=f;return {stop(){},enqueue(){},status(){return {};}};});
  const a=item("QXRT test"),b=item("LLM with QXRT"),c=item("QXRT and LLM",[{tag:"QXRT"}]),d=item("LLM with QXRT");
  const e=item("LLM with QXRT",[{tag:"QXRT"}]);
  await app.beginEdit(a,"QXRT").save("revised");
  const terms=[{word:"QXRT",n:5,exact:true}];
  feed.commit(terms);assert.doesNotMatch(read(a),/QXRT/);
  assert.equal(await app.dismiss(b,"QXRT"),true);
  c.replaceTag("QXRT","kept");
  notify.notify("modify","item-tag",["2-7"],{"2-7":{old:{tag:"QXRT"}}});
  e.removeTag("QXRT");notify.notify("remove","item-tag",["4-7"],{"4-7":{tag:"QXRT"}});
  feed.commit([]);feed.commit(terms);
  app.stop();app.start("test");
  for(const x of [a,b,c,e])assert.doesNotMatch(read(x),/QXRT/);
  assert.match(read(d),/QXRT/);assert.match(read(c),/kept/);
  app.saveRules("方法/QXRT = QXRT",false);
  feed.commit(terms);
  assert.equal(app.learningStatus().terms.length,0);
  for(const x of [a,b,c,e])assert.doesNotMatch(read(x),/QXRT/);
  assert.match(read(d),/QXRT/);assert.equal(a.writes+b.writes+c.writes+d.writes+e.writes,1);
  app.stop();
});
function personalSetup(){
  let feed,scans=0;
  const harness=setup(f=>{feed=f;return {stop(){},enqueue(ids){scans+=ids.length;},status(){return {};}};});
  const {app}=harness;
  const edit=change=>app.editVocabulary({...change,revision:app.learningStatus().revision});
  const vote=(...words)=>feed.commit(words.map(word=>({word,n:6})));
  return {...harness,edit,vote,scans:()=>scans,excluded:key=>feed.exclude().has(key)};
}
test("Global stop rejects a cached term, fallback clue, repeated learning and old writes, and can be restored",async()=>{
  const {app,item,read,vote,edit,scans,excluded}=personalSetup();
  const a=item("LLM QXRT"),b=item("QXRT"),c=item("no",[{tag:"QXRT",type:0}]);
  vote("QXRT","layered oxide");const row=app.snapshot(a);
  assert.match(read(a),/QXRT/);const before=scans();
  edit({action:"hide",word:"QXRT"});
  assert.equal(scans(),before);
  assert.ok(excluded("qxrt"));
  assert.doesNotMatch(read(a),/QXRT/);assert.doesNotMatch(read(b),/QXRT/);
  assert.equal(read(c),"QXRT");assert.equal((await app.write([row])).count,0);
  edit({action:"hide",word:"layered oxide"});
  app.stop();app.start("test");vote("layered oxides","QXRT");
  assert.equal(app.learningStatus().terms.length,0);
  assert.doesNotMatch(read(item("LLM QXRT")),/QXRT/);
  assert.equal(app.snapshot(a).hits.some(h=>h.tag==="QXRT"),false);
  edit({action:"restore",word:"QXRT"});vote("QXRT","layered oxides");
  assert.match(read(a),/QXRT/);assert.equal(app.learningStatus().terms.length,1);
  assert.equal(a.writes+b.writes+c.writes,0);app.stop();
});
test("Merge bilingual spellings in old and new previews, search and saved aliases without touching native data",async()=>{
  const {app,read,item,vote,edit,excluded}=personalSetup();
  const a=item("LLM and layered oxides"),b=item("层状氧化物"),both=item("层状氧化物 and layered oxide"),native=item("原文",[{tag:"layered oxides"}]);
  const before=app.getVocab();vote("layered oxide","层状氧化物");
  assert.match(read(a),/layered oxide/);
  edit({action:"merge",name:"层状氧化物",aliases:["layered oxide","层状氧化物"]});
  assert.ok(excluded("layeredoxide"));assert.equal(app.learningStatus().terms.length,0);
  for(const x of [a,b,both,item("layered oxide")]){
    assert.equal(app.snapshot(x).hits.filter(h=>h.tag==="层状氧化物"&&h.merged).length,1);
    assert.doesNotMatch(read(x),/layered oxide/);
  }
  assert.equal(read(native),"layered oxides");
  assert.equal(app.resolveTag("layered oxides"),"层状氧化物");
  assert.ok(app.search(app.snapshot(native),["层状氧化物"]));
  assert.ok(app.search(app.snapshot(b),["layered","oxide"]));
  assert.equal(app.badges(app.snapshot(native))[0].tag,"层状氧化物");
  app.stop();app.start("test");vote("layered oxide","层状氧化物");
  assert.match(read(a),/层状氧化物/);assert.equal(app.getVocab(),before);
  assert.equal(a.writes+b.writes+both.writes+native.writes,0);
  assert.deepEqual(native.tags,[{tag:"layered oxides"}]);
  edit({action:"merge",name:"层状材料",aliases:["layered oxide"],previous:"层状氧化物"});
  assert.match(read(a),/层状材料/);assert.match(read(b),/层状材料/);
  edit({action:"split",previous:"层状材料"});vote("layered oxide","层状氧化物");
  assert.match(read(a),/layered oxide/);assert.equal(app.resolveTag("layered oxides"),"layered oxides");
  app.stop();
});
test("Per-paper deletions and corrections protect a whole group, including across restarts and unmerge",async()=>{
  const {app,item,vote,read,edit}=personalSetup();
  const a=item("LLM and QXRT"),b=item("LLM and QXRT"),c=item("LLM and QXRT"),d=item("LLM and QXRT");
  vote("QXRT");await app.dismiss(a,"QXRT");await app.beginEdit(b,"QXRT").save("edited");
  edit({action:"merge",name:"光谱层析",aliases:["QXRT"]});
  assert.doesNotMatch(read(a),/光谱层析/);assert.doesNotMatch(read(b),/光谱层析/);
  assert.match(read(b),/edited/);assert.ok(await app.dismiss(c,"光谱层析"));
  app.stop();app.start("test");vote("QXRT");
  assert.match(read(d),/光谱层析/);
  for(const x of [a,b,c])assert.doesNotMatch(read(x),/光谱层析|QXRT/);
  edit({action:"split",previous:"光谱层析"});vote("QXRT");
  assert.doesNotMatch(read(c),/QXRT/);assert.match(read(d),/QXRT/);app.stop();
});
test("A merged name can reuse a canonical facet, with no duplicate suggestions or unattended writes",async()=>{
  const {app,item,read,edit,data}=personalSetup();
  edit({action:"merge",name:"LLM",aliases:["新型语言系统"]});
  const a=item("LLM 新型语言系统"),b=item("新型语言系统"),c=item("LLM",[{tag:"新型语言系统"}]);
  assert.equal(read(a),"◇ LLM");assert.equal(read(b),"◇ LLM");
  assert.equal(read(c),"新型语言系统");
  assert.equal(app.resolveTag("新型语言系统"),"方法/LLM");
  data.set("facettags.auto",true);await app.write([app.snapshot(a),app.snapshot(b)],true);
  assert.equal(a.writes+b.writes,0);
  await app.write([app.snapshot(b)]);assert.ok(b.hasTag("方法/LLM"));app.stop();
});
test("Reject unsafe, empty, stale and overlapping changes atomically",()=>{
  const {app,edit}=personalSetup();
  const rev=app.learningStatus().revision;
  edit({action:"hide",word:"layered oxide"});
  assert.throws(()=>app.editVocabulary({action:"hide",word:"QXRT",revision:rev}),/stale/);
  const merge=(name,...aliases)=>edit({action:"merge",name,aliases});
  assert.throws(()=>merge("layered oxides","xxx"),/conflict/);
  assert.throws(()=>merge("New","<script>"),/word/);
  assert.throws(()=>merge("One","One"),/empty/);
  merge("氧化物","oxide");assert.throws(()=>merge("oxide","XXX"),/conflict/);
  assert.equal(app.learningStatus().edits.groups.length,1);
  assert.equal(app.learningStatus().edits.hidden.length,1);
  app.stop();
});
function reviewSetup(){
  let feed;
  const harness=setup(f=>{feed=f;return {stop(){},enqueue(){},status(){return {};}};});
  const {app}=harness;
  function seed(...names){
    const list=names.map(word=>({word,n:4}));
    const it=feed.relations.rank(list,feed.context());let step;
    do{step=it.next();}while(!step.done);
    feed.commit(list,step.value);return app.learningStatus();
  }
  const decide=(state,action,rec=state.recommendations[0])=>app.editVocabulary({
    action,revision:state.revision,epoch:state.reviewEpoch,id:rec?.id,name:"untrusted",aliases:["untrusted"]});
  const choose=(state,kind,value,rec=state.recommendations[0])=>app.editVocabulary({
    action:"approve",revision:state.revision,epoch:state.reviewEpoch,id:rec.id,choice:{kind,value},
    name:"untrusted",aliases:["untrusted"]});
  return {...harness,seed,decide,choose,evidence:(id,m)=>feed.relations.update(id,m)};
}
test("Only a fresh one-click confirmation uses a recommendation. Ignore persists locally until restored",async()=>{
  const {app,item,read,seed,decide}=reviewSetup();
  const a=item("LLM layered oxide"),b=item("LLM layered oxides"),c=item("Other",[{tag:"layered oxide"}]);
  const before=app.getVocab();
  let s=seed("layered oxide");
  assert.equal(s.recommendations[0].name,"层状氧化物");
  assert.match(read(a),/layered oxide/);assert.equal(s.edits.groups.length,0);
  decide(s,"ignore");assert.equal(app.learningStatus().ignoredCount,1);
  assert.throws(()=>decide(s,"approve"),/stale/);
  app.stop();app.start("test");s=seed("layered oxide");
  assert.equal(s.recommendations.length,0);assert.match(read(b),/layered oxide/);
  decide(s,"resetIgnored");s=seed("layered oxide");
  assert.equal(s.recommendations.length,1);await app.dismiss(b,"layered oxide");
  decide(s,"approve");
  assert.match(read(a),/层状氧化物/);assert.doesNotMatch(read(b),/层状氧化物|layered/);
  assert.equal(app.resolveTag("layered oxide"),"层状氧化物");
  assert.equal(app.resolveTag("untrusted"),"untrusted");
  app.stop();app.start("test");s=seed("layered oxide");
  assert.equal(s.recommendations.length,0);assert.equal(read(c),"layered oxide");
  assert.equal(app.getVocab(),before);assert.equal(a.writes+b.writes+c.writes,0);
  app.stop();
});
test("A recommendation extends an existing personal group without replacing its spelling, aliases or exclusions",()=>{
  const {app,seed,decide}=reviewSetup();
  const edit=change=>app.editVocabulary({...change,revision:app.learningStatus().revision});
  edit({action:"merge",name:"首选名称",aliases:["layered oxide","my term"]});
  const first=seed("层状氧化物");assert.equal(first.recommendations[0].name,"首选名称");
  const refresh=seed("层状氧化物","lattice oxygen");
  assert.throws(()=>decide(first,"approve"),/stale/);
  decide(refresh,"approve",refresh.recommendations.find(s=>s.name==="首选名称"));
  for(const tag of ["层状氧化物","layered oxides","my term"])assert.equal(app.resolveTag(tag),"首选名称");
  edit({action:"hide",word:"lattice oxygen"});
  assert.equal(seed("lattice oxygen").recommendations.length,0);
  app.setOption("adaptive",false);assert.equal(app.learningStatus().recommendations.length,0);
  app.stop();
});
test("Keeping SIBs aliases the suggested Chinese name, both expansions and NIBs without changing saved tags",async()=>{
  const {app,item,read,seed,choose,evidence,query}=reviewSetup();
  const meta={title:"Sodium-ion batteries (SIBs) and Na-ion batteries (NIBs)",abstract:"",tags:[]};
  evidence(1,meta);evidence(2,meta);
  const native=item("other",[{tag:"钠离子电池"}]),a=item("Sodium-ion batteries"),b=item("NIBs");
  const s=seed("SIBs","NIBs");
  assert.equal(s.recommendations[0].name,"钠离子电池");
  assert.ok(await app.dismiss(b,"NIBs"));
  choose(s,"term","SIBs");
  const group=app.learningStatus().edits.groups[0];
  assert.equal(group.name,"SIBs");
  for(const word of ["钠离子电池","sodium-ion battery","Na-ion battery","NIBs"]){
    assert.ok(group.aliases.includes(word),word);
    assert.equal(app.resolveTag(word),"SIBs");
    assert.ok(app.search(app.snapshot(native),query(word)),word);
  }
  assert.doesNotMatch(read(b),/SIBs|NIBs|钠离子电池/);
  assert.match(read(a),/SIBs/);assert.doesNotMatch(read(a),/钠离子电池/);
  assert.equal(read(native),"钠离子电池");
  assert.equal(a.writes+b.writes+native.writes,0);
  app.stop();app.start("test");seed("NIBs","SIBs");
  assert.equal(app.resolveTag("钠离子电池"),"SIBs");
  assert.doesNotMatch(read(b),/SIBs|NIBs|钠离子电池/);
  assert.equal(app.resolveTag("untrusted"),"untrusted");
  app.stop();
});
test("Custom preferred name becomes searchable across native and suggested spellings and survives restart",()=>{
  const {app,item,read,seed,choose}=reviewSetup();
  const a=item("layered oxide"),b=item("层状氧化物"),saved=item("other",[{tag:"layered oxides"}]);
  const state=seed("layered oxide");
  choose(state,"custom","  自定义层状物  ");
  for(const tag of ["layered oxides","层状氧化物","layered oxide"])assert.equal(app.resolveTag(tag),"自定义层状物");
  for(const x of [a,b])assert.match(read(x),/自定义层状物/);
  assert.equal(read(saved),"layered oxides");
  assert.ok(app.search(app.snapshot(saved),["自定义层状物"]));
  assert.equal(a.writes+b.writes+saved.writes,0);
  app.stop();app.start("test");seed("layered oxide");
  assert.match(read(a),/自定义层状物/);app.stop();
});
test("An extended recommendation can switch to a previous manual alias without losing other names",()=>{
  const {app,seed,choose}=reviewSetup();
  app.editVocabulary({revision:app.learningStatus().revision,action:"merge",name:"原名称",aliases:["layered oxide","my term"]});
  const state=seed("层状氧化物");
  choose(state,"term","my term");
  for(const tag of ["层状氧化物","layered oxides","原名称"])assert.equal(app.resolveTag(tag),"my term");
  app.stop();
});
test("Unknown, stale, empty, invalid, stopped and conflicting destinations are rejected atomically",()=>{
  const {app,seed,choose}=reviewSetup();
  const edit=change=>app.editVocabulary({...change,revision:app.learningStatus().revision});
  edit({action:"hide",word:"blocked"});edit({action:"merge",name:"one",aliases:["another"]});
  const s=seed("layered oxide");
  const before=JSON.stringify(s.edits);
  for(const name of ["","  ","!!!","feature/name","A|B","a".repeat(65)])assert.throws(()=>choose(s,"custom",name),/word/);
  for(const name of ["blocked","one","another"])assert.throws(()=>choose(s,"custom",name),/conflict/);
  assert.throws(()=>choose(s,"term","made-up"),/stale/);
  assert.throws(()=>choose(s,"bad","layered oxide"),/stale/);
  seed("layered oxide");
  assert.throws(()=>choose(s,"custom","stale name"),/stale/);
  assert.equal(JSON.stringify(app.learningStatus().edits),before);
  app.stop();
});
