// SPDX-License-Identifier: MPL-2.0
// Prefer feature detection. A library view in Zotero 11 has its own DOM and
// collections tree. In older builds the window has just one ZoteroPane.
const FTCompat=(()=>{
  function library(w){
    const pane=w?.ZoteroPane;
    return pane&&"libraryView" in pane?pane.libraryView:pane;
  }
  function inLibrary(w){
    const tabs=w.Zotero_Tabs;
    return tabs?.selectedIsLibrary??(!tabs?.selectedID||tabs.selectedID==="zotero-pane");
  }
  function element(w,pane,id){
    if(pane?.getElement)return pane.getElement(id);
    if(w.ZoteroPane&&"libraryView" in w.ZoteroPane)return null;
    return w.document.getElementById(id);
  }
  function column(options){
    const m=Zotero.ItemTreeManager;
    if(m.registerColumn)return m.registerColumn(options);
    // Early 7.x owns cleanup by pluginID. Unregistering the promised key
    // after shutdown can remove a column from a freshly enabled instance.
    m.registerColumns(options).catch(err=>Zotero.logError(err));
    return null;
  }
  function removeColumn(key){
    if(!key)return;
    return Zotero.ItemTreeManager.unregisterColumn(key);
  }
  function refresh(){
    if(Zotero.ItemTreeManager.refreshColumns)return Zotero.ItemTreeManager.refreshColumns();
    return Zotero.Notifier.trigger("refresh","itemtree",[]);
  }
  const menus=new Map();
  let open;
  function attachMenus(w){
    if(!open||!w||w.closed||menus.has(w))return;
    const d=w.document,buttons=[];
    for(const id of ["menu_ToolsPopup","zotero-itemmenu"]){
      const popup=d.getElementById(id);
      if(!popup)continue;
      const button=d.createXULElement("menuitem");
      button.id="facettags-"+id;
      button.setAttribute("label",open.label);
      button.addEventListener("command",()=>open.run(w,null,id==="menu_ToolsPopup"));
      popup.appendChild(button);buttons.push(button);
    }
    if(buttons.length)menus.set(w,buttons);
  }
  function detachMenus(w){
    for(const button of menus.get(w)||[])button.remove();
    menus.delete(w);
  }
  function legacyMenus(label,run){
    open={label,run};
    for(const w of Zotero.getMainWindows())attachMenus(w);
  }
  function stopMenus(){
    open=null;
    for(const w of menus.keys())detachMenus(w);
  }
  return {library,inLibrary,element,column,removeColumn,refresh,legacyMenus,attachMenus,detachMenus,stopMenus};
})();
