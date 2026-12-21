// SPDX-License-Identifier: MPL-2.0
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const Display=vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../src/display.js"),"utf8")+"\nFTDisplay");
const data=["method/LLM","topic/LLM","Li-rich","精读","相变","XRD"];
const tags=()=>data.map(tag=>({tag}));
const names=rows=>Array.from(rows,row=>row.tag);
const a={libraryID:1,key:"A"},b={libraryID:1,key:"B"};
function setup(store=new Map()){
  let changes=0;
  const view=Display.create({read:(k,f)=>store.get(k)??f,write:(k,v)=>store.set(k,v),
    normalize:t=>t.toLowerCase(),changed:()=>changes++});
  return {store,view,changes:()=>changes};
}
test("dragging a hidden term orders only this paper, with full fallback and persistence",()=>{
  const {view,store,changes}=setup();
  const source=tags();
  assert.equal(view.move(a,source,"XRD",0),true);
  assert.deepEqual(names(view.arrange(a,source)),["XRD",...data.slice(0,5)]);
  assert.deepEqual(names(view.arrange(b,source)),data);
  assert.deepEqual(names(view.arrange({...a,libraryID:2},source)),data);
  assert.deepEqual(names(source),data);
  assert.equal(changes(),1);
  const reopened=setup(store).view;
  assert.equal(reopened.arrange(a,source)[0].tag,"XRD");
  reopened.rename(a,"XRD","衍射分析");
  const updated=[{tag:"衍射分析"},...source.slice(0,5),{tag:"future"}];
  assert.equal(reopened.arrange(a,updated)[0].tag,"衍射分析");
  assert.equal(reopened.arrange(a,updated).at(-1).tag,"future");
  assert.ok(!names(reopened.arrange(a,source.slice(0,5))).includes("XRD"));
  reopened.reset(a);assert.equal(reopened.hasOrder(a),false);
  assert.deepEqual(names(reopened.arrange(a,source)),data);
});
test("pins, manual order, qualified tags and a display limit never remove candidates",()=>{
  const {view,store}=setup();const rows=tags();
  view.pin("相变");view.pin("topic/LLM");view.setLimit(2);
  assert.deepEqual(names(view.arrange(b,rows)).slice(0,2),["topic/LLM","相变"]);
  view.move(a,view.arrange(a,rows),"精读",0);
  assert.deepEqual(names(view.arrange(a,rows)).slice(0,2),["精读","topic/LLM"]);
  assert.equal(view.arrange(a,rows).length,6);
  assert.equal(view.pinned("method/LLM"),false);
  view.pin("topic/LLM");view.reset(a);
  assert.deepEqual(names(view.arrange(a,rows)).slice(0,2),["相变","method/LLM"]);
  assert.equal(setup(store).view.limit,2);
  view.pin("相变");assert.deepEqual(names(view.arrange(b,rows)),data);
});
test("palette and exact colors persist with contrasting ink, removal and qualified keys",()=>{
  const {view,store}=setup();
  for(const c of [...Display.palette,"#03214b","#FFFFFe","#777777"]){
    assert.ok(view.colorize("topic/LLM",c));
    assert.equal(setup(store).view.color("topic/llm"),c.toLowerCase());
    assert.equal(view.color("method/LLM"),undefined);
    const rgb=c.slice(1).match(/../g).map(n=>parseInt(n,16)/255);
    const lum=rgb.reduce((s,n,i)=>s+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4),0);
    assert.ok((Display.ink(c)==="#ffffff"?1.05/(lum+.05):(lum+.05)/.05)>=4.5);
  }
  assert.ok(view.colorize("__proto__","#112233"));
  assert.equal(view.color("__proto__"),"#112233");
  view.colorize("topic/LLM",null);
  assert.equal(setup(store).view.color("topic/LLM"),undefined);
});
test("invalid settings, malformed prefs and cancelled drops are inert",()=>{
  const {view,changes}=setup(new Map([["visibleTags",-3],["colorsV1","{}"],["pinsV1","["],["orderV1.1.A","[false,2]"]]));
  for(const v of [NaN,0,1.2,-1,9,"7",null])view.setLimit(v);
  for(const v of ["url(x)","fff","#aabbc","#ff00ff00",42])assert.equal(view.colorize("XRD",v),false);
  for(const v of [0,-1,10,NaN,1.1])assert.equal(view.move(a,tags(),data[0],v),false);
  assert.equal(view.move(a,tags(),"absent",0),false);
  assert.equal(view.limit,4);assert.equal(changes(),0);
  assert.deepEqual(names(view.arrange(a,tags())),data);
});
