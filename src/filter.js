// SPDX-License-Identifier: MPL-2.0
// A library-view-local filter over the items Zotero already supplies to its main tree.
// Compare qualified tags (including historic names), never the abbreviated chip text.
const FTFilter=(()=>{
  const key=tag=>FT.canon(FT.mappedTag(tag));
  function matches(labels,conditions,resolve=tag=>tag){
    return conditions.every(k=>labels.some(r=>key(resolve(r.tag))===k));
  }
  // Older item trees expose a single row. Do not borrow another tab's row.
  const rowsOf=view=>view.collectionTreeRows??(view.collectionTreeRow?[view.collectionTreeRow]:[]);
  function create(w,{listFor,render,fail,visible=()=>true,resolveTag=tag=>tag,pane=w.ZoteroPane}){
    const selected=new Map();
    let session=null,disposed=false,work=Promise.resolve(),timer=0;
    const current=s=>s&&rowsOf(s.view).length===1&&rowsOf(s.view)[0]===s.row;
    function update(){
      if(!disposed)render([...selected.values()].map(({tag,label})=>{
        const target=resolveTag(tag);
        return {tag,label:target===tag?label:target.split("/").at(-1)};
      }),session?.count);
    }
    function release(){
      const s=session;
      session=null;
      selected.clear();
      if(timer)w.clearTimeout(timer);
      timer=0;
      if(s){
        s.view.onRefresh.removeListener(onRefresh);
        if(s.row.getItems===s.filtered){
          if(s.original)Object.defineProperty(s.row,"getItems",s.original);
          else delete s.row.getItems;
        }
      }
      update();
      return s;
    }
    function onRefresh(){
      if(!session)return;
      if(!current(session))release(); // The user navigated to another folder.
      else update();
    }
    async function filterItems(s,items){
      const conditions=[...selected.keys()],result=[],ids=new Set(),checked=new Map();
      let start=Date.now();
      for(const item of items){
        // A native full-text search may return only a matching child PDF.
        const parent=item.parentItemID?Zotero.Items.get(item.parentItemID):item;
        if(!parent)continue;
        if(!checked.has(parent.id))checked.set(parent.id,matches(listFor(parent),conditions,resolveTag));
        if(checked.get(parent.id)){
          ids.add(parent.id);
          result.push(item);
        }
        // The first pass may have to match several hundred rules per abstract.
        // Yield by elapsed time even in small collections.
        if(Date.now()-start>=8){
          await new Promise(resolve=>w.setTimeout(resolve,0));
          if(session!==s||!current(s))return items;
          start=Date.now();
        }
      }
      s.count=ids.size;
      return result;
    }
    function snapshot(pane){
      const view=pane.itemsView,rows=rowsOf(view);
      return {id:rows[0]?.id,selection:view.getSelectedItems(true),
        query:rows[0]?.searchText||"",mode:rows[0]?.searchMode,
        tags:[...(rows[0]?.tags||[])]};
    }
    function nativeFilters(pane,row,query,mode,tags){
      const search=pane.getElement?pane.getElement("zotero-tb-search"):w.document.getElementById("zotero-tb-search");
      const box=search?.searchTextbox;
      if(box)box.value=query;
      row.setSearch(query,mode);
      pane.tagSelector?.clearTagSelection();
      for(const name of tags)pane.tagSelector?.getTagSelection().add(name);
      row.setTags(new Set(tags));
    }
    async function begin(){
      const view=pane?.itemsView;
      if(!view||!pane.collectionsView)return;
      const previous=snapshot(pane);
      const library=Zotero.Libraries.userLibraryID,id="L"+library;
      if(rowsOf(view).length!==1||previous.id!==id)await pane.collectionsView.selectLibrary(library);
      if(disposed)return;
      const [row]=rowsOf(view);
      if(rowsOf(view).length!==1||row?.id!==id||typeof row.getItems!=="function")return;
      const s={pane,view,row,previous,original:Object.getOwnPropertyDescriptor(row,"getItems")};
      // Zotero supports native search text and saved tags, but no predicate
      // for previews. Decorate just this view's current library row while active.
      const getItems=row.getItems;
      s.filtered=async function(...args){
        const items=await getItems.apply(this,args);
        if(args[0]?.unfiltered||session!==s||!current(s))return items;
        return filterItems(s,items);
      };
      row.getItems=s.filtered;
      session=s;
      view.onRefresh.addListener(onRefresh);
      if(row.searchText||row.tags?.size)nativeFilters(pane,row,"",row.searchMode,[]);
      return s;
    }
    async function reset(){
      const s=release();
      if(!current(s))return;
      const {view,pane,previous}=s;
      if(previous.id&&previous.id!==s.row.id){
        await pane.collectionsView.selectByID(previous.id);
        if(disposed)return;
      }
      const row=rowsOf(view)[0];
      const back=row?.id===previous.id&&rowsOf(view).length===1;
      if(back&&(previous.query||previous.tags.length)){
        nativeFilters(pane,row,previous.query,previous.mode,previous.tags);
        await view.refresh();
      }else if(current(s))await view.refresh();
      if(back&&row===rowsOf(view)[0]&&previous.selection.length)
        await view.selectItems(previous.selection,true);
    }
    function enqueue(fn){
      work=work.then(()=>!disposed&&fn()).catch(async e=>{
        const s=release();
        if(current(s)&&!w.closed)await s.view.refresh().catch(err=>Zotero.logError(err));
        if(!disposed)fail(e);
      });
      return work;
    }
    function toggle(tag,label,itemID){
      return enqueue(async()=>{
        if(session&&!current(session))release();
        const target=resolveTag(tag),k=key(target);
        if(!k)return;
        if(selected.has(k)&&selected.size===1)return reset();
        const s=session||await begin();
        if(!s)return;
        if(selected.has(k))selected.delete(k);
        else selected.set(k,{tag,label});
        s.count=null;
        update();
        await s.view.refreshAndMaintainSelection();
        if(session===s&&current(s)&&itemID&&s.count)await s.view.selectItems([itemID],true);
      });
    }
    function invalidate(){
      if(!session||disposed)return;
      // A preference edit can merge two active filters, or split them again.
      if([...selected].some(([k,v])=>key(resolveTag(v.tag))!==k)){
        const active=[...selected.values()];
        selected.clear();
        for(const v of active)selected.set(key(resolveTag(v.tag)),v);
        update();
      }
      if(timer)return;
      if(!visible()){session.deferred=true;return;}
      const s=session;
      s.deferred=false;
      timer=w.setTimeout(()=>{
        timer=0;
        enqueue(async()=>{
          if(s!==session||!current(s))return;
          if(!visible()){s.deferred=true;return;}
          await s.view.refreshAndMaintainSelection();
        });
      },140);
    }
    function resume(){
      if(session?.deferred&&visible())invalidate();
    }
    function dispose(unloading=false){
      disposed=true;
      const s=release();
      if(!unloading&&current(s)&&!w.closed)s.view.refresh().catch(e=>Zotero.logError(e));
    }
    return {toggle,clear:()=>enqueue(reset),invalidate,resume,dispose,has:tag=>selected.has(key(resolveTag(tag)))};
  }
  return {create,matches,key};
})();
