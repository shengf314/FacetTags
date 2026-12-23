// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=fs.readFileSync(path.join(__dirname,"../src/compat.js"),"utf8");
const load=Zotero=>vm.runInNewContext(code+"\n;FTCompat",{Zotero});
test("Legacy columns rely on the host shutdown observer, without delayed duplicate removal",async()=>{
  const calls=[];
  const compat=load({ItemTreeManager:{async registerColumns(o){calls.push(o.pluginID);return "key";},
    unregisterColumns:assert.fail},Notifier:{trigger:(name,type)=>calls.push([name,type])},logError:assert.fail});
  const key=compat.column({dataKey:"paper",pluginID:"facet"});
  compat.removeColumn(key);compat.refresh();
  await Promise.resolve();
  assert.deepEqual(calls,["facet",["refresh","itemtree"]]);
});
test("Current item tree API registers and removes its own key",()=>{
  const calls=[];
  const compat=load({ItemTreeManager:{registerColumn:o=>o.dataKey,registerColumns:assert.fail,
    unregisterColumn:k=>calls.push(k),refreshColumns:()=>calls.push("refresh")}});
  const key=compat.column({dataKey:"facet.key"});
  compat.refresh();compat.removeColumn(key);
  assert.deepEqual(calls,["refresh","facet.key"]);
});
test("Legacy menus attach exactly once to each window and clean up on unload or disable",()=>{
  const nodes=new Set(),commands=[];
  function make(){
    return {document:{getElementById:()=>({appendChild:b=>nodes.add(b)}),
      createXULElement:()=>({setAttribute(){},addEventListener(_name,fn){this.run=fn;},remove(){nodes.delete(this);}})}};
  }
  const a=make(),b=make(),compat=load({getMainWindows:()=>[a]});
  compat.legacyMenus("FacetTags",(w,_items,tools)=>commands.push([w===a,tools]));
  compat.attachMenus(a);compat.attachMenus(b);
  assert.equal(nodes.size,4);
  for(const n of nodes)n.run();
  assert.deepEqual(commands,[[true,true],[true,false],[false,true],[false,false]]);
  compat.detachMenus(a);assert.equal(nodes.size,2);
  compat.stopMenus();compat.attachMenus(a);assert.equal(nodes.size,0);
});
test("Missing or unloaded library views never borrow the primary tab's DOM",()=>{
  const w={ZoteroPane:{libraryView:null},document:{getElementById:assert.fail},
    Zotero_Tabs:{selectedID:"reader",selectedIsLibrary:false}};
  const compat=load({});
  assert.equal(compat.library(w),null);
  assert.equal(compat.inLibrary(w),false);
  assert.equal(compat.element(w,null,"zotero-items-tree"),null);
  w.ZoteroPane.libraryView={getElement:()=>42};
  assert.equal(compat.element(w,compat.library(w),"zotero-items-tree"),42);
});
