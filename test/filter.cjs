// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=["core","filter"].map(k=>fs.readFileSync(path.join(__dirname,"../src",k+".js"),"utf8")).join("\n");
function setup(root=false,visible=()=>true,resolveTag){
  const items=[{id:1,tags:["指标/SOH","方法/PINN"]},{id:2,tags:["指标/SOH"]},
    {id:3,tags:["方法/PINN"]},{id:4,tags:["方法/大语言模型"]},{id:5,parentItemID:1}];
  const Zotero={Libraries:{userLibraryID:1},Items:{get:id=>items.find(x=>x.id===id)},logError:assert.fail};
  const FTFilter=vm.runInNewContext(code+"\n;FTFilter",{Zotero});
  const events=new Set(),box={value:""},state={};
  class Row{
    constructor(id,source){this.id=id;this.items=source;this.tags=new Set();}
    async getItems(){return this.searchText==="pdf"?[items[4]]:this.items;}
    setSearch(text,mode){this.searchText=text;this.searchMode=mode;}
    setTags(tags){this.tags=tags;}
  }
  const library=new Row("L1",items),folder=new Row("C23",[items[0]]);
  const view={
    collectionTreeRows:[root?library:folder],
    onRefresh:{addListener:f=>events.add(f),removeListener:f=>events.delete(f)},
    getSelectedItems:()=>[1],
    async selectItems(ids){state.selection=Array.from(ids);},
    async refresh(){
      state.results=Array.from(await this.collectionTreeRows[0].getItems(),i=>i.id);
      for(const f of events)f();
    },
    async refreshAndMaintainSelection(){await this.refresh();}
  };
  const tree={async selectByID(id){view.collectionTreeRows=[id==="L1"?library:folder];await view.refresh();},
    selectLibrary:id=>tree.selectByID("L"+id)};
  const tags=new Set();
  const pane={itemsView:view,collectionsView:tree,tagSelector:{getTagSelection:()=>tags,clearTagSelection:()=>tags.clear()}};
  const w={ZoteroPane:pane,document:{getElementById:()=>({searchTextbox:box})},setTimeout,clearTimeout};
  const f=FTFilter.create(w,{visible,resolveTag,listFor:item=>(item.tags||[]).map(tag=>({tag})),
    render:(conditions,count)=>Object.assign(state,{conditions,count}),fail:e=>{throw e;}});
  return {f,FTFilter,view,tree,events,library,folder,state,items,box,tags,pane,w};
}
test("Zotero 7–9 single collection row supports intersection, clear and folder restore",async()=>{
  const {f,view,tree,library,folder,state,events}=setup();
  delete view.collectionTreeRows;
  view.collectionTreeRow=folder;
  view.refresh=async function(){
    state.results=Array.from(await this.collectionTreeRow.getItems(),i=>i.id);
    for(const cb of events)cb();
  };
  tree.selectByID=async id=>{view.collectionTreeRow=id==="L1"?library:folder;await view.refresh();};
  await f.toggle("指标/SOH","SOH");
  assert.deepEqual(state.results,[1,2,5]);
  await f.toggle("方法/PINN","PINN");
  assert.deepEqual(state.results,[1,5]);
  await f.clear();
  assert.equal(view.collectionTreeRow,folder);
  assert.equal(events.size,0);
  assert.equal(Object.hasOwn(library,"getItems"),false);
});
test("Zotero 11 filters stay in their own views, including teardown during another active tab",async()=>{
  const a=setup(true),b=setup(true);
  const w={...a.w,ZoteroPane:{libraryView:a.pane}};
  const attach=({pane})=>a.FTFilter.create(w,{pane,fail:assert.fail,render:()=>{},
    listFor:item=>(item.tags||[]).map(tag=>({tag}))});
  const one=attach(a),two=attach(b);
  await one.toggle("指标/SOH","SOH");
  w.ZoteroPane.libraryView=b.pane;
  await two.toggle("方法/PINN","PINN");
  assert.deepEqual(a.state.results,[1,2,5]);
  assert.deepEqual(b.state.results,[1,3,5]);
  a.view.refresh=assert.fail;
  one.dispose(true);
  assert.equal(a.events.size,0);
  assert.equal(Object.hasOwn(a.library,"getItems"),false);
  assert.ok(two.has("方法/PINN"));
  assert.equal(b.events.size,1);
  await two.clear();
  assert.deepEqual(b.state.results,[1,2,3,4,5]);
});
test("Main window uses the whole personal library, ANDs tags, selects clicked paper and restores folder",async()=>{
  const {f,view,state,folder,library,events}=setup();
  await f.toggle("指标/SOH","SOH",2);
  assert.equal(view.collectionTreeRows[0],library);assert.equal(state.count,2);
  assert.deepEqual(state.results,[1,2,5]);assert.deepEqual(state.selection,[2]);
  await f.toggle("方法/PINN","PINN",1);
  assert.equal(state.count,1);assert.deepEqual(state.results,[1,5]);
  await f.toggle("指标/SOH","SOH");
  assert.equal(state.count,2);assert.equal(f.has("指标/SOH"),false);
  assert.deepEqual(state.results,[1,3,5]);
  await f.clear();
  assert.equal(view.collectionTreeRows[0],folder);
  assert.deepEqual(state.selection,[1]);assert.equal(events.size,0);
  assert.equal(Object.hasOwn(library,"getItems"),false);
});
test("Qualified keys distinguish same short names, unify legacy tags and skip unfiltered requests",async()=>{
  const {f,library,state}=setup(true);
  await f.toggle("方法/LLM","LLM");
  assert.equal(f.has("方法/大语言模型"),true);assert.deepEqual(state.results,[4]);
  assert.equal((await library.getItems({unfiltered:true})).length,5);
  await f.toggle("主题/LLM","LLM");assert.equal(state.count,0);
  await f.toggle("主题/LLM","LLM");await f.toggle("方法/大语言模型","LLM");
  assert.equal(state.results.length,5);assert.equal(state.conditions.length,0);
});
test("Native quick search and saved tags are restored and a PDF hit uses its parent",async()=>{
  const {f,view,library,state,box,tags}=setup(true);
  library.setSearch("old","fields");library.setTags(new Set(["oldTag"]));box.value="old";
  await f.toggle("指标/SOH","SOH");
  assert.equal(box.value,"");assert.equal(library.tags.size,0);
  library.setSearch("pdf");await view.refresh();
  assert.deepEqual(state.results,[5]);assert.equal(state.count,1);
  await f.clear();
  assert.equal(box.value,"old");assert.equal(library.searchMode,"fields");
  assert.ok(tags.has("oldTag")&&library.tags.has("oldTag"));
});
test("Manual folder navigation and plugin unload release the item hook",async()=>{
  const {f,library,state,tree,events}=setup(true);
  const original=library.getItems;
  await f.toggle("指标/SOH","SOH");await tree.selectByID("C23");
  assert.equal(state.conditions.length,0);assert.equal(library.getItems,original);
  await f.toggle("指标/SOH","SOH");f.dispose();
  assert.equal(library.getItems,original);assert.equal(events.size,0);
});
test("Rapid clicks stay ordered and a changed paper is re-evaluated",async()=>{
  const {f,items,state}=setup();
  await Promise.all([f.toggle("指标/SOH","SOH"),f.toggle("方法/PINN","PINN")]);
  assert.equal(state.count,1);
  items[2].tags.push("指标/SOH");f.invalidate();f.invalidate();
  await new Promise(resolve=>setTimeout(resolve,200));
  assert.equal(state.count,2);f.dispose();
});
test("Reader defers automatic filter refresh and catches up once on returning",async()=>{
  let library=true,refreshes=0;
  const {f,items,state,view}=setup(true,()=>library);
  await f.toggle("指标/SOH","SOH");
  const refresh=view.refresh.bind(view);
  view.refresh=async()=>{refreshes++;await refresh();};
  items[2].tags.push("指标/SOH");
  f.invalidate();library=false;
  await new Promise(resolve=>setTimeout(resolve,185));
  f.invalidate();f.resume();
  assert.equal(refreshes,0);assert.equal(state.count,2);
  library=true;f.resume();f.resume();
  await new Promise(resolve=>setTimeout(resolve,185));
  assert.equal(refreshes,1);assert.equal(state.count,3);
  library=false;f.invalidate();await f.clear();
  library=true;f.resume();assert.equal(state.conditions.length,0);f.dispose();
});
test("Filter matches saved names in either language and collapses active synonyms when merged",async()=>{
  let merged=false;
  const resolve=tag=>merged&&tag==="oxide"?"氧化物":tag;
  const {f,items,state,view}=setup(true,()=>true,resolve);
  items[0].tags.push("oxide");items[1].tags.push("氧化物");items[2].tags.push("oxide");
  await f.toggle("oxide","oxide");await f.toggle("氧化物","氧化物");assert.equal(state.count,0);
  merged=true;f.invalidate();await view.refresh();
  assert.equal(state.conditions.length,1);assert.equal(state.count,3);
  assert.ok(f.has("oxide")&&f.has("氧化物"));
  await f.toggle("指标/SOH","SOH");assert.equal(state.count,2);
  await f.toggle("oxide","oxide");assert.equal(state.conditions.length,1);
  await f.clear();f.dispose();
});
