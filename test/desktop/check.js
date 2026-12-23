// SPDX-License-Identifier: MPL-2.0
async function runLocalCheck(){
 const expectedProfile=PROFILE_PATH,expectedData=DATA_PATH;
 if(PathUtils.profileDir!==expectedProfile||Zotero.DataDirectory.dir!==expectedData){
   await IOUtils.writeUTF8(REPORT_PATH,JSON.stringify(["Unexpected profile or data directory"]));return;
 }
 const file=REPORT_PATH;
 const result=[];
 const log=async v=>{result.push(v);await IOUtils.writeUTF8(file,JSON.stringify(result,null,2),{tmpPath:file+".tmp"});};
 try{
   const check=async(label,ok)=>{if(!ok)throw Error(label);await log(label);};
   const wait=async f=>{for(let i=0;i<100;i++){if(f())return f();await Zotero.Promise.delay(100);}throw Error("Timeout "+f);};

   const w=Zotero.getMainWindow(),d=w.document,tabs=w.Zotero_Tabs;
   const sleep=ms=>Zotero.Promise.delay(ms);

   await log({z:Zotero.version,locale:Zotero.locale,menu:!!Zotero.MenuManager,info:!!Zotero.ItemPaneManager?.registerInfoRow,col:!!Zotero.ItemTreeManager?.registerColumn,legacyCol:!!Zotero.ItemTreeManager?.registerColumns,preferences:!!Zotero.FacetTagsPreferences,tabs:tabs.selectedID,multi:!!w.ZoteroPane.libraryView});
   await wait(()=>w.ZoteroPane?.itemsView);
   const tree=d.getElementById("zotero-items-tree"),pane=d.getElementById("zotero-item-details"),view=w.ZoteroPane.itemsView;
   const box=pane?.getPanes?.().find(n=>n.dataset.pane==="info")||d.querySelector("#zotero-item-pane info-box, #zotero-item-pane item-box");
   await log({tree:tree?.id,pane:pane?.id,box:box?.localName,cols:view._getColumns?.().map(x=>x.dataKey)?.filter(x=>x.includes('facet')),row:!!view.collectionTreeRow,rows:!!view.collectionTreeRows,events:!!view.onRefresh,refresh:!!view.refreshAndMaintainSelection,colsFn:!!view._getColumns,visible:tree?.querySelector(".row")?.id});
   await log(["locale",Zotero.locale,"version",Zotero.version]);
   const add=async (title,tag)=>{
     const x=new Zotero.Item("journalArticle");x.libraryID=Zotero.Libraries.userLibraryID;
     x.setField("title",title);
     if(tag)x.addTag(tag,0);
     await x.saveTx();return x;
   };
   const show=async x=>{
      await view.selectItems([x.id],true);
      await wait(()=>box.item?.id===x.id&&box.querySelector(".ftag-add"));
      await sleep(180);
   };
   const chip=(name="QXRT")=>[...box.querySelectorAll(".ftag-wrap .ftag-chip")].find(v=>v.dataset.ftTag===name);

   const shot=async (win,name,rect)=>{
      const c=win.document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
      const {x=0,y=0,width=win.innerWidth,height=win.innerHeight}=rect||{};
      const r=new win.DOMRect(Math.floor(x),Math.floor(y),Math.ceil(width),Math.ceil(height));
      const bg=win.matchMedia("(prefers-color-scheme: dark)").matches?"#282828":"#ffffff";
      const snap=await win.browsingContext.currentWindowGlobal.drawSnapshot(r,2,bg);
      c.width=snap.width;c.height=snap.height;
      c.getContext("2d").drawImage(snap,0,0);
      const blob=await new Promise(res=>c.toBlob(res,"image/png"));
      await IOUtils.write(file.replace("report.json",name+".png"),new Uint8Array(await blob.arrayBuffer()));
      await log([name,x,y,width,height,c.width,c.height]);
   };

   w.resizeTo(1490,880);await sleep(260);
   for(const [i,col] of view._getColumns().entries()){
     if(col.dataKey.endsWith("inlineTags")&&col.hidden)view.tree._columns.toggleHidden(i);
   }
   await sleep(400);

   // Synthetic records with known intersections, no private library data.
   const refs=[
  "NASICON solid electrolyte with high ionic conductivity and grain boundaries",
  "Grain boundaries in glass ceramics",
  "Sc/Mg Co-Doping in Na3Zr2Si2PO12 solid-state electrolytes",
  "Ionic conductivity in NASICON thin films",
  "NASICON solid electrolyte for sodium metal batteries",
  "NASICON ceramic membranes for desalination",
  "Thermal expansion of NASICON nanocrystals",
  "Interface stability in NASICON solid electrolytes",
  "Grain boundary resistance in NASICON ceramics",
  "NASICON electrolytes in low temperature cells"
];
   const items=[];
   await Zotero.DB.executeTransaction(async()=>{
     for(const [i,ref] of refs.entries()){
       const x=new Zotero.Item("journalArticle");
       x.libraryID=Zotero.Libraries.userLibraryID;
       x.setField("title",ref);
       if(i===0)x.addTag("/done",0);
       if(i===2)x.addTag("Batteries",0);
       await x.save();items.push(x);
     }
   });
   await wait(()=>view.rowCount===10);
   await sleep(5300);
   await show(items[0]);
   const chips=()=>[...box.querySelectorAll(".ftag-wrap .ftag-chip")];
   const tags=()=>chips().map(e=>[e.textContent,e.dataset.ftRole,e.dataset.ftTag]);
   await log(tags());
   await wait(()=>/文库自学|Learned/.test(chip("NASICON")?.title));
   await check("NASICON · learned",/文库自学|Learned/.test(chip("NASICON")?.title));
   await check("role color in info",new Set(chips().map(e=>w.getComputedStyle(e).backgroundColor)).size>=2);
   await check("preferences",!!Zotero.FacetTagsPreferences);
   await check("main column",tree.querySelectorAll(".ftag-line .ftag-chip[data-ft-role]").length>=15);
   const click=async (name,expected)=>{
     const tag=await wait(()=>chips().find(c=>c.dataset.ftTag.toLowerCase()===name.toLowerCase()));
     const started=Date.now();
     tag.dispatchEvent(new w.MouseEvent('click',{bubbles:true,detail:1,cancelable:true}));
     if(expected==null)await sleep(1150);
     else {
       // Only send one event. Measure actual completion instead of assuming a fixed CPU speed.
       await wait(()=>view.rowCount===expected);
       await log(["settled",name,view.rowCount,Date.now()-started]);
       await sleep(350);
     }
   };
   await click("NASICON",8);const all=view.rowCount;await log(["NASICON",all]);
   await show(items[0]);await click("Ionic Conductivity",2);
   await log(["intersection",view.rowCount]);
   await check("intersection",all===8&&view.rowCount===2);
   d.querySelector(".ftag-clear").click();
   await wait(()=>view.rowCount===10&&!d.querySelector(".ftag-bar"));
   await sleep(1000);
   await show(items[2]);await wait(()=>chip("Na3Zr2Si2PO12"));await log(tags());
   await check("formula + doping",!!chip("Na3Zr2Si2PO12")&&!!chip("Co-Doping"));
   const rect=box.querySelector(".ftag-wrap").getBoundingClientRect();
   await shot(w,"info",{x:rect.x-5,y:rect.y-4,width:rect.width+10,height:rect.height+8});
   await show(items[0]);
   chip("NASICON").closest(".ftag-slot").querySelector(".ftag-dismiss").click();
   await sleep(900);
   await show(items[4]);await check("per-paper dismissal",!!chip("NASICON"));
   const extra=await add("NASICON solid electrolyte with grain boundaries and high ionic conductivity");
   await sleep(2600);
   await show(items[0]);await check("dismissal survives learning",!chip("NASICON"));
   await check("native tags unchanged",items[0].hasTag("/done")&&items[2].hasTag("Batteries")&&items.reduce((n,x)=>n+x.getTags().length,0)===2);
   if(!chip("/done"))box.querySelector(".ftag-more")?.click();
   await wait(()=>chip("/done"));
   await check("status provenance",/Zotero 普通标签|Zotero regular tag/.test(chip("/done").title));
   await check("not offered for auto-deletion",!chip("/done").closest(".ftag-slot")?.querySelector(".ftag-dismiss"));
   const marked=await add("study of the NASICON electrolyte");
   marked.addTag("external",1);
   await marked.saveTx();await sleep(420);await show(marked);
   if(!chip("external"))box.querySelector(".ftag-more")?.click();
   await wait(()=>chip("external"));
   await check("automatic provenance",/Zotero 自动标签|Zotero automatic tag/.test(chip("external").title));
   if(tabs.addLibraryTab){
     const first=w.ZoteroPane.libraryView,firstID=tabs.selectedID;
     await show(items[4]);await click("NASICON");
     await wait(()=>view.rowCount<12&&!!first.querySelector(".ftag-clear"));
     await check("click during learning",view.rowCount<12);
     first.querySelector(".ftag-clear").click();await wait(()=>view.rowCount===12);
     await sleep(650);
     const fromList=await wait(()=>first.querySelector('.ftag-line .ftag-chip[data-ft-tag="NASICON"]'));
     fromList.dispatchEvent(new w.MouseEvent('click',{bubbles:true,detail:1,cancelable:true}));
     await wait(()=>view.rowCount<12&&!!first.querySelector(".ftag-clear"));
     const firstN=view.rowCount;
     await check("first filter",firstN>1&&firstN<12&&!!first.querySelector(".ftag-clear"));
     const id=tabs.addLibraryTab({select:true});
     const next=await wait(()=>tabs.selectedID===id&&w.ZoteroPane.libraryView?.tabID===id&&w.ZoteroPane.libraryView.loaded&&w.ZoteroPane.libraryView);
     const list=next.itemsView;
     await wait(()=>list.rowCount===12);
     await list.selectItems([items[2].id],true);
     const co=await wait(()=>next.querySelector('.ftag-wrap .ftag-chip[data-ft-tag="Co-Doping"]'));
     await check("second tab unfiltered",!next.querySelector(".ftag-clear")&&list.rowCount===12);
     await check("2nd tab chips",next.querySelectorAll(".ftag-line .ftag-chip").length>0);
     co.dispatchEvent(new w.MouseEvent('click',{detail:1,bubbles:true,cancelable:true}));
     await wait(()=>list.rowCount===1&&next.querySelector(".ftag-clear"));
     await check("separate filters",view.rowCount===firstN&&list.getRow(0).ref.id===items[2].id);
     await tabs.select(firstID);await sleep(450);
     first.querySelector(".ftag-clear").click();
     await wait(()=>view.rowCount===12);
     await check("first cleared independently",list.rowCount===1&&!!next.querySelector(".ftag-clear"));
     await tabs.select(id);await sleep(420);
     await tabs.close(id);await sleep(480);
     await check("tab teardown",view.rowCount===12&&!first.querySelector(".ftag-clear"));
   }
   const user=await add("test record","my note");
   await sleep(850);await show(user);
   const enter=async code=>{
      const input=await wait(()=>box.querySelector(".ftag-input"));
      input.value=code;
      input.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true}));
      await wait(()=>user.hasTag(code)&&chip(code));
   };
   box.querySelector(".ftag-add").click();await enter("test keyword");
   await check("add",user.hasTag("my note"));
   chip("test keyword").dispatchEvent(new w.MouseEvent("dblclick",{bubbles:true,detail:2,cancelable:true}));
   await enter("updated keyword");
   await check("rename",!user.hasTag("test keyword")&&user.hasTag("my note"));
   // Allow the native field's focus and scroll events to settle after editing.
   await sleep(650);
   const target=await wait(()=>chip("updated keyword"));
   // Zotero 7.0.32 on macOS handles button=2/buttons=0 from a non-mouse
   // source as Ctrl+Enter in platformKeys.js. Send a right-button press
   // on the actual chip and verify that the color dialog opens there.
   const bounds=target.getBoundingClientRect();
   const x=Math.floor(bounds.left+bounds.width/2),y=Math.floor(bounds.top+bounds.height/2);
   await check("color target under pointer",target.contains(d.elementFromPoint(x,y)));
   for(const type of ["mousedown","contextmenu","mouseup"]){
     target.dispatchEvent(new w.MouseEvent(type,{bubbles:true,view:w,button:2,
       buttons:type==="mouseup"?0:2,clientX:x,clientY:y,detail:1,cancelable:true}));
   }
   const color=await wait(()=>d.querySelector(".ftag-chooser .ftag-swatch"));
   color.click();
   await wait(()=>chip("updated keyword")?.dataset.ftColor);
   await check("color",!!chip("updated keyword")?.dataset.ftColor);
   if(!Zotero.MenuManager){
     await check("legacy menus",!!d.getElementById("facettags-menu_ToolsPopup")&&!!d.getElementById("facettags-zotero-itemmenu"));
   }
   const pref=await Zotero.Utilities.Internal.openPreferences("facettags-preferences");
   const opt=await wait(()=>pref?.document?.querySelector('#facettags-preferences [data-option="visibleTags"]'));
   await check("settings default",opt.value==="4");
   opt.value="1";opt.dispatchEvent(new pref.Event("change",{bubbles:true}));
   await sleep(700);
   await check("settings applied",box.querySelectorAll(".ftag-wrap .ftag-chip").length===1);
   pref.close();await sleep(400);
   let manager;
   try{manager=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs").AddonManager;}
   catch{manager=ChromeUtils.import("resource://gre/modules/AddonManager.jsm").AddonManager;}
   const addon=await manager.getAddonByID("facettags@zotero-extensions.local");
   await check("active 1.2.0",addon.isActive&&addon.version==="1.2.0");
   await addon.disable();await sleep(700);
   await check("clean disable",!d.querySelector(".ftag-wrap,.ftag-line,.ftag-bar,.ftag-legacy-row,#facettags-menu_ToolsPopup")&&!Zotero.FacetTagsPreferences);
   await addon.enable();await sleep(1300);await show(items[2]);await show(user);
   await check("display limit retained",chips().length===1);
   if(!chip("updated keyword"))box.querySelector(".ftag-more")?.click();
   await wait(()=>chip("updated keyword"));
   await check("re-enable",!!Zotero.FacetTagsPreferences&&box.querySelectorAll(".ftag-wrap").length===1&&!!chip("updated keyword")?.dataset.ftColor);
   await show(items[0]);box.querySelector(".ftag-more")?.click();await sleep(120);
   await check("dismissal persists",!chip("NASICON")&&items[0].hasTag("/done"));
   await log("PASS");
 }catch(e){
    await log(String(e)+" "+e.stack);
    try{
      const w=Zotero.getMainWindow(),d=w.document;
      await log({chips:d.querySelectorAll(".ftag-chip").length,slot:d.querySelectorAll(".ftag-info-active").length,bar:d.querySelectorAll(".ftag-bar").length,rows:w.ZoteroPane.itemsView?.rowCount,conditions:[...d.querySelectorAll(".ftag-condition")].map(x=>x.textContent),info:d.querySelector("[data-custom-row-id*='paper']")?.outerHTML.slice(0,430),errors:Services.console.getMessageArray().filter(x=>/facettags|ft-ui-test/i.test(x.message||x.sourceName||"")).slice(-4).map(x=>x.message?.slice(0,350))});
    }catch{}
 }
 finally{Zotero.Utilities.Internal.quit();}
}
