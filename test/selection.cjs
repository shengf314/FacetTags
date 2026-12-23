// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=["compat","selection"].map(n=>fs.readFileSync(path.join(__dirname,"../src/"+n+".js"),"utf8")).join("\n");
const feature=vm.runInNewContext(code+"\n;FTSelection",{Zotero:{logError:assert.fail}});
function setup(){
  const tasks=new Map(),drawn=[];
  let seq=0,enable=true;
  const schedule=fn=>{tasks.set(++seq,fn);return seq;};
  const cancel=id=>tasks.delete(id);
  const run=id=>{const fn=tasks.get(id);tasks.delete(id);fn?.();};
  const article=n=>({id:n,isRegularItem:()=>true});
  const pane={skipRender:false,_pendingRender:false,initialized:true,isConnected:true,
    tabID:"zotero-pane",item:article(1),querySelector:()=>null,
    contains:target=>target==="oldPane",
    render(){this._pendingRender=false;drawn.push(this.item.id);}};
  const host={contains:()=>false,getAttribute:()=>null};
  const view={getRow:i=>({ref:article(i)}),selection:{count:1,isSelected:i=>i===1}};
  const w={document:{getElementById:key=>key==="zotero-item-details"?pane:host},
    ZoteroPane:{itemsView:view},Zotero_Tabs:{selectedID:"zotero-pane"},
    requestAnimationFrame:schedule,setTimeout:schedule,cancelAnimationFrame:cancel,clearTimeout:cancel};
  const sel=feature.create(w,()=>enable);
  function click(index,extra={},interactive=false){
    const cell={parentElement:{id:"item-tree-main-default-row-"+index}};
    const target={closest:q=>q.startsWith("#zotero-items-tree")?cell:(interactive?{}:null)};
    sel.onMouseDown({button:0,detail:1,target,...extra});
  }
  function select(id){pane.item=article(id);if(pane.skipRender)pane._pendingRender=true;else pane.render();}
  return {w,host,view,pane,tasks,drawn,sel,click,select,run,disable(){enable=false;}};
}
test("Zotero 11 deferred updates use the selected library tab, never the original pane",()=>{
  const {w,pane,view,click,select,drawn,sel}=setup();
  const getElement=w.document.getElementById;
  w.document.getElementById=assert.fail;
  pane.tabID="library-two";
  w.ZoteroPane={libraryView:{itemsView:view,tabID:pane.tabID,getElement}};
  w.Zotero_Tabs={selectedID:pane.tabID,selectedIsLibrary:true};
  click(2);select(2);
  assert.equal(pane.skipRender,true);
  sel.finish();
  assert.deepEqual(drawn,[2]);
  w.Zotero_Tabs.selectedIsLibrary=false;
  click(3);
  assert.equal(pane.skipRender,false);
});
test("Plain clicks allow native selection and coalesce pending detail updates",()=>{
  const {click,select,pane,run,drawn,tasks}=setup();
  click(2);select(2);click(3);select(3);
  assert.ok(pane.skipRender);assert.deepEqual(drawn,[]);
  run(2);assert.deepEqual(drawn,[]);run(3);
  assert.deepEqual(drawn,[3]);assert.equal(tasks.size,0);assert.ok(!pane.skipRender);
});
test("Timeout or plugin disable releases the native pane exactly once",()=>{
  for(const mode of ["timeout","stop"]){
    const {click,select,sel,pane,tasks,drawn,run}=setup();click(2);select(2);
    if(mode==="timeout")run(1);else sel.finish();
    sel.finish();assert.deepEqual(drawn,[2]);assert.equal(tasks.size,0);assert.equal(pane.skipRender,false);
  }
});
test("Click without a changed item, inactive library and native tab ownership",()=>{
  const {w,click,sel,pane,drawn,select}=setup();
  click(2);sel.finish();assert.deepEqual(drawn,[]);assert.equal(pane.skipRender,false);
  click(2);select(2);w.Zotero_Tabs.selectedID="reader-1";sel.finish();
  assert.ok(pane.skipRender&&pane._pendingRender);assert.deepEqual(drawn,[]);
});
test("Editors, controls, other selections and unsupported versions stay native",()=>{
  const {click,w,host,view,pane,tasks,disable}=setup();
  for(const e of [{shiftKey:true},{ctrlKey:true},{button:2},{detail:2},{defaultPrevented:true}])click(2,e);
  click(1);click(2,{},true);view.selection.count=2;click(2);view.selection.count=1;
  host.contains=()=>true;click(2);host.contains=()=>false;
  view.viewMode="duplicates";click(2);view.viewMode="";
  w.Zotero_Tabs.selectedID="reader";click(2);w.Zotero_Tabs.selectedID="zotero-pane";
  pane._pendingRender=undefined;click(2);pane._pendingRender=false;
  const get=view.getRow;view.getRow=undefined;click(2);view.getRow=get;
  const isSelected=view.selection.isSelected;view.selection.isSelected=undefined;click(2);view.selection.isSelected=isSelected;
  pane.querySelector=()=>true;click(2);pane.querySelector=()=>null;
  disable();click(2);assert.equal(tasks.size,0);assert.equal(pane.skipRender,false);
});
test("Only actions in stale fields are blocked while the new article is pending",()=>{
  const {click,select,sel}=setup();let stopped=0,prevented=0;
  const e={target:"oldPane",type:"click",stopImmediatePropagation(){stopped++;},preventDefault(){prevented++;}};
  click(2);select(2);
  assert.equal(sel.blockStaleTarget(e),true);
  assert.equal(sel.blockStaleTarget({...e,target:"library"}),false);
  assert.equal(sel.blockStaleTarget({...e,type:"keydown",key:"Tab"}),false);
  sel.finish();assert.equal(sel.blockStaleTarget(e),false);
  assert.equal(stopped,1);assert.equal(prevented,1);
});
