// SPDX-License-Identifier: MPL-2.0
// Only use Zotero's existing deferred-render flag for a direct, single paper
// selection. The tree still runs all native mouse events and selection callbacks.
const FTSelection=(()=>{
  function create(w,enabled){
    const d=w.document;
    let pending=null;
    function finish(job=pending){
      if(!job||job!==pending)return;
      pending=null;
      const {pane}=job;
      w.cancelAnimationFrame(job.frame);
      w.clearTimeout(job.fallback);
      w.clearTimeout(job.afterPaint);
      // Zotero owns skipRender while another tab is active. It consumes
      // _pendingRender itself when the user returns to the library.
      if(w.closed||w.Zotero_Tabs?.selectedID!=="zotero-pane")return;
      try{
        if(!pane.skipRender)return;
        pane.skipRender=false;
        if(pane.isConnected&&pane._pendingRender){
          Promise.resolve(pane.render()).catch(e=>Zotero.logError(e));
        }
      }catch(e){Zotero.logError(e);}
    }
    function onMouseDown(e){
      if(pending||e.button!==0||e.detail!==1||e.defaultPrevented||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey)return;
      const cell=e.target?.closest?.("#zotero-items-tree .row > .cell");
      if(!cell||!enabled()||w.Zotero_Tabs?.selectedID!=="zotero-pane")return;
      if(e.target.closest("button,a,input,textarea,select,[role=button],.clickable,.twisty,.tag-swatch,[contenteditable=true]"))return;
      const row=cell.parentElement;
      const idx=/-row-(\d+)$/.exec(row.id);
      const view=w.ZoteroPane?.itemsView;
      if(!idx||!view||typeof view.getRow!=="function"||typeof view.selection?.isSelected!=="function"||
         view.viewMode==="duplicates"||view.selection.count!==1||
         view.selection.selectEventsSuppressed||view.selection.isSelected(+idx[1]))return;
      const item=view.getRow(+idx[1])?.ref;
      if(typeof item?.isRegularItem!=="function"||!item.isRegularItem()||item.isFeedItem||item.deleted)return;
      const pane=d.getElementById("zotero-item-details");
      const host=d.getElementById("zotero-item-pane");
      if(!host||host.getAttribute("collapsed")==="true"||host.contains(d.activeElement)||
         !pane?.initialized||pane.tabID!=="zotero-pane"||typeof pane.item?.isRegularItem!=="function"||!pane.item.isRegularItem()||
         pane.skipRender!==false||pane._pendingRender!==false||typeof pane.render!=="function"||
         pane.extraItems?.length||pane.querySelector(".ftag-edit"))return;
      // Never leave the old article's editing controls clickable during a switch.
      const job=pending={pane};
      try{
        pane.skipRender=true;
        job.fallback=w.setTimeout(()=>finish(job),48);
        job.frame=w.requestAnimationFrame(()=>{
          if(pending===job)job.afterPaint=w.setTimeout(()=>finish(job),0);
        });
      }catch(e){finish(job);Zotero.logError(e);}
    }
    function blockStaleTarget(e){
      // Changing pointer-events for the entire pane would itself force a style
      // update on every click. Ignore actions only while its old fields are stale.
      if(!pending?.pane._pendingRender||!pending.pane.contains(e.target))return false;
      if(e.type.startsWith("key")&&e.key!=="Enter"&&e.key!==" ")return false;
      e.stopImmediatePropagation();
      e.preventDefault();
      return true;
    }
    return {onMouseDown,finish,blockStaleTarget};
  }
  return {create};
})();
