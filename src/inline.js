// SPDX-License-Identifier: MPL-2.0
// Inline presentation and window-local controls. Only explicit editor commits save.
const FTInline=(()=>{
  const windows=new Map();
  const descriptions=new WeakMap();
  const html="http://www.w3.org/1999/xhtml";
  let api,infoID,columnID;
  const rowSelector=".meta-row[data-custom-row-id]";
  const tagsCell=".row > .cell.zoterostyle-tags";
  // Zotero keeps the library and an item-details deck for each reader alive.
  // Only the current tab needs an overlay. Native info callbacks still return
  // plain text immediately, including for panes Zotero builds in the background.
  const inLibrary=FTCompat.inLibrary;
  const css=`
    .ftag-line,.ftag-wrap { display:flex; align-items:center; min-width:0; gap:3px; line-height:1.34; }
    /* A single visible line of whole chips. The browser measures the actual text
       (including mixed CJK/Latin fonts) and wraps any surplus below the clip. */
    .ftag-line { flex:1 1 auto; width:100%; overflow:clip; white-space:nowrap; flex-wrap:wrap;
      align-content:flex-start; height:calc(1.34em + 3px); row-gap:6px;
      font-size:.83em; pointer-events:auto; }
    .ftag-wrap { flex-wrap:wrap; flex:1; max-width:100%; padding:2px 0; gap:4px; font-size:.91em; }
    .ftag-wrap .ftag-add,.ftag-wrap .ftag-ok,.ftag-wrap .ftag-more {
      appearance:none; display:inline-flex; align-items:center; justify-content:center;
      min-width:0; margin:0; padding:0; color:inherit; background:transparent; cursor:pointer;
      font:inherit; line-height:1; width:1.48em; height:1.48em; box-sizing:border-box;
      border-radius:4px; border:1px solid transparent; }
    .ftag-wrap .ftag-add { border-color:color-mix(in srgb,currentColor 34%,transparent); }
    .ftag-wrap .ftag-more { width:auto; padding:0 .25em; }
    .ftag-wrap button:hover,.ftag-wrap button:focus-visible { background:color-mix(in srgb,currentColor 12%,transparent); }
    .ftag-edit { display:inline-flex; align-items:center; min-width:0; max-width:100%; gap:2px; }
    .ftag-wrap .ftag-input { appearance:none; margin:0; box-sizing:border-box; font:inherit; min-width:0;
      padding:1px 4px; line-height:1.34; background:Field; color:FieldText; border-radius:3px;
      border:1px solid AccentColor; outline:none; }
    .ftag-wrap .ftag-ok { flex:none; background:color-mix(in srgb,AccentColor 20%,transparent); }
    .ftag-chip { display:inline-block; box-sizing:border-box; border-radius:3px; padding:1px .32em;
      max-width:100%; min-width:0; font-weight:500; letter-spacing:normal; font-style:normal;
      color:#24598c; background-color:#dfedff; overflow-wrap:anywhere; }
    .ftag-chip[data-tone="topic"] { background-color:#ece5ff; color:#603396; }
    .ftag-chip[data-tone="feature"] { background-color:#d6f3eb; color:#006052; }
    .ftag-chip[data-tone="saved"] { background-color:#ffedc9; color:#754300; }
    .ftag-chip[data-tone="element"] { background-color:#ffeadf; color:#903b19; }
    .ftag-chip[data-tone="theme"] { background-color:#e0e5ff; color:#383e91; }
    .ftag-chip[data-tone="subject"] { background-color:#cff2f8; color:#10556b; }
    .ftag-chip[data-tone="metric"] { background-color:#ffe0e8; color:#912244; }
    .ftag-chip[data-tone="keyword"] { background-color:#e6e9ef; color:#364257; }
    .ftag-line .ftag-chip { flex:0 0 auto; text-overflow:ellipsis; overflow:hidden; line-height:1.34; }
    .ftag-wrap .ftag-chip:is([data-suggested],[data-automatic])::before { content:"◇"; margin-right:.17em; font-size:.86em; }
    .ftag-wrap .ftag-chip[data-automatic]::before { content:"◆"; }
    /* The dismiss button sits on top of the source marker. Hovering never
       moves the label, the neighbours, or the add button. */
    .ftag-slot { display:inline-flex; position:relative; min-width:0; max-width:100%; }
    .ftag-wrap .ftag-dismiss { appearance:none; display:flex; justify-content:center; align-items:center;
      position:absolute; inset-inline-start:0; top:50%; transform:translateY(-50%); box-sizing:border-box;
      margin:0; padding:0; min-width:0; width:1.06em; height:1.24em; border:0; border-radius:3px;
      background:#ba3344; color:white; font:inherit; font-weight:600; line-height:1;
      opacity:0; pointer-events:none; cursor:pointer; }
    .ftag-slot:hover .ftag-dismiss,.ftag-slot .ftag-dismiss:focus-visible { opacity:1; pointer-events:auto; }
    .ftag-wrap .ftag-dismiss:is(:hover,:focus-visible) { background:#98192b; color:white; }
    .ftag-slot:has(.ftag-edit) .ftag-dismiss { display:none; }
    .ftag-slot:is(:hover,:has(.ftag-dismiss:focus-visible)) .ftag-chip::before { visibility:hidden; }
    /* Leave room for the add button in narrow Info panes without scaling the text. */
    .ftag-wrap:has(> :is(.ftag-chip,.ftag-slot):nth-child(5)) { column-gap:3px; }
    .ftag-wrap:has(> :is(.ftag-chip,.ftag-slot):nth-child(5)) .ftag-chip { padding-inline:.18em; }
    .ftag-wrap:has(> :is(.ftag-chip,.ftag-slot):nth-child(5)) .ftag-chip::before { margin-right:.06em; }
    .ftag-line .ftag-chip[data-suggested] { border-bottom:1px dotted currentColor; }
    .ftag-wrap .ftag-chip[data-abstract]:not([data-ft-color]) { opacity:.84; }
    .ftag-chip[data-ft-tag] { cursor:pointer; pointer-events:auto; user-select:none; }
    .ftag-chip[data-ft-tag]:hover,.ftag-chip[data-ft-tag]:focus-visible { outline:1px solid currentColor; outline-offset:-1px; }
    .ftag-chip[aria-pressed="true"] { box-shadow:inset 0 0 0 1.5px currentColor; }
    .ftag-bar { display:flex; flex-wrap:wrap; gap:5px; align-items:center; flex:none;
      padding:4px 9px; border-bottom:1px solid rgba(128,128,128,.3); font-size:.9em; }
    .ftag-bar button { appearance:none; font:inherit; padding:2px 6px; min-width:0; margin:0;
      border:0; border-radius:4px; cursor:pointer; color:inherit; background:transparent; }
    .ftag-bar button.ftag-condition { background:#dfedff; color:#24598c; max-width:50%;
      overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .ftag-bar button:hover { text-decoration:underline; }
    .ftag-total { margin-inline-start:auto; opacity:.8; font-variant-numeric:tabular-nums; }
    .ftag-info-active > .custom-row-value { display:none !important; }
    @media (prefers-color-scheme:dark) {
      .ftag-chip,.ftag-bar button.ftag-condition { background-color:#263f5a; color:#bbdbff; }
      .ftag-chip[data-tone="topic"] { background-color:#48365f; color:#ead5ff; }
      .ftag-chip[data-tone="feature"] { background-color:#174941; color:#a2efda; }
      .ftag-chip[data-tone="saved"] { background-color:#534225; color:#ffdfa7; }
      .ftag-chip[data-tone="element"] { background-color:#603a2b; color:#ffd0b7; }
      .ftag-chip[data-tone="theme"] { background-color:#33386b; color:#d6d9ff; }
      .ftag-chip[data-tone="subject"] { background-color:#154551; color:#b0f0fb; }
      .ftag-chip[data-tone="metric"] { background-color:#59263a; color:#ffccdd; }
      .ftag-chip[data-tone="keyword"] { background-color:#354150; color:#d8e2f5; }
    }
  `;
  function rank(tag,topic){
    if(tag==="指标/SOH")return 101;
    if(/^结构\/|^Structure\//i.test(tag))return 100;
    if(/^(方法|Method)\/(PINN|LSTM|SVM|SPM)$/.test(tag))return 98;
    if(/^(指标|表征|Technique)\//i.test(tag)||/^(方法|Method)\/(LLM|CNN|GNN|RAG|NLP|DFT)$/.test(tag))return 99;
    if(/^(现象|策略|Phenomenon|Strategy)\//i.test(tag))return 95;
    if(/^条件\/(原位|operando|ex situ)$/i.test(tag))return 94;
    if(/^(方法|Method)\/(主动学习|Active learning|多模态|Multimodal)$/i.test(tag))return 90;
    if(/^问题\/(预测|机制研究|优化|有序|应变)$/.test(tag))return 69;
    if(topic)return 85;
    if(/^体系\/富锂锰基/.test(tag))return 83;
    if(/^(方法|表征|Method|Technique|材料)\//i.test(tag))return 74;
    if(/^(元素|Element)\//i.test(tag))return 52;
    if(/^体系\//.test(tag))return 40;
    return 68;
  }
  const tones={theme:"theme",subject:"subject",structure:"structure",metric:"metric",topic:"topic",
    context:"element",method:"feature",keyword:"keyword",status:"saved"};
  function labels(tags,hits,known,learnedRoles,types=""){
    const result=[],seen=new Set();
    function insert(tag,h,nativeAutomatic=false){
      const key=FT.canon(tag);
      if(!key||seen.has(key))return;
      seen.add(key);
      const topic=FT.isTopic(tag);
      const show=known.has(FT.mappedTag(tag))?FT.mappedTag(tag):tag;
      const label=(known.has(show)||topic)&&FT.safeTag(show)?show.split("/")[1]:tag;
      const role=h?.role||FTFacets.role(tag)||learnedRoles?.get(FTAdaptive.identity(tag))||(h?"keyword":"");
      const tone=/^(元素|Element)\//i.test(tag)?"element":tones[role]||(topic?"topic":known.has(tag)?"feature":"saved");
      const minor=role==="status"||FTFacets.broad.test(tag);
      const priority=(minor?-90:h?(h.field==="title"?120:0):240)+rank(tag,topic)
        +(h?.local?Math.min(8,(h.confidence-105)/3):h?.learned?5:0);
      result.push({tag,label,tone,role,priority,nativeAutomatic,source:h?.field||"saved",word:h?.word||"",support:h?.support||0,merged:!!h?.merged,local:!!h?.local});
    }
    for(let i=0;i<tags.length;i++)insert(tags[i],undefined,types[i]==="1");
    for(const h of hits)if(h.picked){
      if(h.tag==="问题/有序"&&hits.some(x=>x.picked&&/^现象\/.*有序/.test(x.tag)))continue;
      if(h.tag==="问题/应变"&&hits.some(x=>x.picked&&x.tag==="现象/零应变"))continue;
      insert(h.tag,h);
    }
    // Keep a composite phase visible and give other clues room before repeating its parts.
    if(result.some(r=>r.tag==="结构/P2-O3")){
      for(const r of result)if(r.source!=="saved"&&/^结构\/(P2|O3)$/.test(r.tag))r.priority-=70;
    }
    result.sort((a,b)=>b.priority-a.priority);
    const counts=new Map();
    for(const r of result)counts.set(r.label,(counts.get(r.label)||0)+1);
    for(const r of result)if(counts.get(r.label)>1)r.label=r.tag;
    return result;
  }
  function describe(r){
    const t=api.t;
    const name=r.tag+(r.role?" · "+FTFacets.title(r.role,t):"");
    if(r.automatic)return "◆ "+name+" · "+t("FacetTags 自动写入","Saved automatically by FacetTags");
    if(r.source==="saved")return name+" · "+(r.nativeAutomatic?
      t("Zotero 自动标签","Zotero automatic tag"):t("Zotero 普通标签","Zotero regular tag"));
    const origin=r.merged?t("合并词 · ","Merged term · "):r.support?t("文库自学 · "+r.support+" 篇 · ","Learned from "+r.support+" papers · "):r.local?t("单篇提取 · ","This paper · "):"";
    return "◇ "+name+" · "+origin+(r.source==="title"?t("题名","Title"):t("摘要","Abstract"))+" · "+r.word;
  }
  function text(list){
    return list.map(r=>(r.source==="saved"?"":"◇ ")+r.label).join(" · ");
  }
  function element(d,name,cls){
    const el=d.createElementNS(html,name);el.className=cls;return el;
  }
  function paint(d,list,pane,editor=null,expanded=false,libraryView=undefined){
    const out=element(d,"span",pane?"ftag-wrap":"ftag-line");
    const limit=api.display.limit;
    if(expanded)out.dataset.ftExpanded="";
    let title=descriptions.get(list);
    if(title===undefined){title=list.map(describe).join("\n");descriptions.set(list,title);}
    out.title=title;
    out.setAttribute("aria-label",text(list));
    for(const r of list.slice(0,pane&&expanded?list.length:limit)){
      const chip=element(d,"span","ftag-chip");
      chip.dataset.tone=r.tone;
      if(r.role)chip.dataset.ftRole=r.role;
      chip.dataset.ftTag=r.tag;
      api.display.paint(chip,r.tag);
      chip.setAttribute("role","button");
      if(pane)chip.tabIndex=0;
      chip.setAttribute("aria-pressed",String(!!windows.get(d.defaultView)?.filter.has(r.tag,libraryView)));
      if(r.source!=="saved")chip.dataset.suggested="";
      if(r.automatic)chip.dataset.automatic="";
      if(r.source==="abstract")chip.dataset.abstract="";
      chip.textContent=r.label;
      chip.title=(pane?describe(r):out.title)+"\n"+(editor?
        api.t("单击筛选，双击或按 F2 编辑，拖动或 Alt + ←/→ 排序，右键设置颜色与优先级",
          "Click to filter, double-click or F2 to edit, drag or Alt + ←/→ to reorder, right-click for color and priority"):
        api.t("点击筛选，再点取消","Click to filter, click again to remove"));
      if(editor&&(r.source!=="saved"||r.automatic)){
        out.append(editor.removable(chip,r,list));
      }else out.append(chip);
    }
    if(pane&&list.length>limit){
      const more=element(d,"button","ftag-more");
      more.type="button";
      more.textContent=expanded?api.t("收起","Less"):"… "+(list.length-limit);
      more.setAttribute("aria-expanded",String(expanded));
      more.title=expanded?api.t("收起","Show less"):api.t("显示全部标签","Show all tags");
      more.setAttribute("aria-label",more.title);
      more.addEventListener("click",e=>{
        e.stopPropagation();editor?.cancelClick();
        const next=paint(d,list,true,editor,!expanded);
        out.replaceWith(next);
        next.querySelector(".ftag-more")?.focus({preventScroll:true});
      });
      out.append(more);
    }
    if(editor)editor.addButton(out);
    return out;
  }
  function listFor(item){
    try{return api?.preview(item)?.labels||[];}catch{return [];}
  }
  function itemAt(w,node){
    const id=node.closest(".row")?.id||"";
    const m=/-row-(\d+)$/.exec(id);
    if(!m)return;
    const pane=node.closest("library-view")||FTCompat.library(w);
    return pane?.itemsView?.getRow(Number(m[1]))?.ref;
  }
  function filterBar(w,queue,pane){
    const d=w.document,t=api.t;
    const bar=element(d,"div","ftag-bar");
    const total=element(d,"span","ftag-total");
    total.setAttribute("role","status");
    const selector=".ftag-chip[data-ft-tag]";
    let last="";
    function button(cls,label,title,action){
      const b=element(d,"button",cls);
      b.type="button";b.textContent=label;b.title=title;
      b.setAttribute("aria-label",title);
      b.addEventListener("click",action);
      return b;
    }
    function render(conditions,count){
      const next=JSON.stringify(conditions);
      if(last!==next){
        last=next;
        for(const chip of (pane.getElement?pane:d).querySelectorAll(selector))
          chip.setAttribute("aria-pressed",String(filter.has(chip.dataset.ftTag)));
        bar.replaceChildren();
        if(!conditions.length)bar.remove();
        else{
          const hint=element(d,"span","ftag-scope");
          hint.textContent=t("我的文库","My Library");
          bar.append(hint);
          for(const {tag,label} of conditions){
            const name=conditions.filter(c=>c.label===label).length>1?tag:label;
            if(bar.childElementCount>1)bar.append(t("且","AND"));
            const token=button("ftag-condition",name+" ×",t("移除 ","Remove ")+tag,()=>filter.toggle(tag,label));
            token.dataset.ftCondition=tag;api.display.paint(token,tag);bar.append(token);
          }
          bar.append(total,button("ftag-clear",t("清除","Clear"),t("清除标签筛选并返回","Clear tag filters and return"),()=>filter.clear()));
          FTCompat.element(w,pane,"zotero-items-pane")?.before(bar);
        }
      }
      if(conditions.length)total.textContent=count==null?"…":t(count+" 篇",count+(count===1?" paper":" papers"));
      queue();
    }
    const filter=FTFilter.create(w,{pane,resolveTag:api.resolveTag,listFor,render,visible:()=>inLibrary(w)&&FTCompat.library(w)===pane,fail(e){
      Zotero.logError(e);
      w.alert(t("标签筛选未完成，请重试。","Could not filter by tag. Please try again."));
    }});
    return {filter,bar};
  }
  function controls(w,queue){
    const d=w.document,t=api.t,selector=".ftag-chip[data-ft-tag]";
    const views=new Map();
    function drop(pane,unloading=true){
      const state=views.get(pane);
      if(!state)return;
      views.delete(pane);
      state.filter.dispose(unloading);
      state.bar.remove();
    }
    const filter={
      has:(tag,pane=FTCompat.library(w))=>views.get(pane)?.filter.has(tag)??false,
      invalidate(){for(const state of views.values())state.filter.invalidate();},
      resume(){views.get(FTCompat.library(w))?.filter.resume();},
      drop,
      dispose(){for(const pane of views.keys())drop(pane,false);}
    };
    const select=(chip,item)=>{
      const pane=chip.closest("library-view")||FTCompat.library(w);
      if(!pane?.itemsView||pane!==FTCompat.library(w))return;
      if(!views.has(pane))views.set(pane,filterBar(w,queue,pane));
      return views.get(pane).filter.toggle(chip.dataset.ftTag,chip.textContent,item?.id);
    };
    const editor=FTEditor.create(w,{element,t,beginEdit:api.beginEdit,select,listFor,dismiss:api.dismiss});
    const selection=FTSelection.create(w,api.fastSelection);
    const arrangement=FTDisplay.bind(w,{display:api.display,element,t,editor,listFor});
    function handle(e){
      if(arrangement.block(e))return;
      if(selection.blockStaleTarget(e))return;
      const chip=e.target?.closest?.(selector);
      if(!chip){
        if(e.type==="mousedown")selection.onMouseDown(e);
        return;
      }
      if(e.button>0)return;
      const keyboard=e.type.startsWith("key");
      const box=chip.closest("info-box")||chip.closest("item-box");
      const editable=box&&box.editable!==false;
      if(keyboard&&e.key!=="Enter"&&e.key!==" "&&!(editable&&e.key==="F2"))return;
      // Stop the tree from changing selection on mousedown, dragging the row,
      // or opening a PDF on double-click. Keep native swatches untouched.
      e.stopImmediatePropagation();
      e.preventDefault();
      if(keyboard&&(e.type!=="keydown"||e.repeat))return;
      const item=box?.item||itemAt(w,chip);
      if(editable&&e.type==="mousedown")arrangement.start(chip,e,item);
      if(editable&&(!keyboard||e.key==="F2"))return editor.click(chip,e,item);
      if(!keyboard&&(e.type!=="click"||e.detail>1))return;
      editor.cancelClick();
      select(chip,item);
    }
    const events=["mousedown","mouseup","click","dblclick","dragstart","keydown","keyup","keypress"];
    for(const type of events)d.addEventListener(type,handle,true);
    return {filter,editor,dispose(){
      for(const type of events)d.removeEventListener(type,handle,true);
      arrangement.dispose();selection.finish();editor.dispose();filter.dispose();
    }};
  }
  function connect(w){
    if(!api||!w||w.closed)return;
    if(windows.has(w)){windows.get(w).queue();return;}
    const d=w.document;
    const style=element(d,"style","ftag-styles");style.textContent=css+FTDisplay.css;
    d.documentElement.append(style);
    const lang=element(d,"link","ftag-lang");
    lang.setAttribute("rel","localization");lang.setAttribute("href","facettags.ftl");
    (d.head||d.documentElement).append(lang);
    let frame=0,timeout=0,tree,observer,legacyObserver,legacyPane,rowsDirty=true,checkItems=true;
    const seen=new WeakMap(),owners=new WeakMap();
    function queue(rows=true){
      if(rows){rowsDirty=true;checkItems=true;}
      if(frame||w.closed)return;
      frame=w.requestAnimationFrame(draw);
      // Zotero can throttle animation frames when the window loses focus.
      // Do not leave a pending frame blocking subsequent tag updates.
      timeout=w.setTimeout(flush,180);
    }
    function flush(){
      if(frame)w.cancelAnimationFrame(frame);
      draw();
    }
    function draw(){
      if(timeout)w.clearTimeout(timeout);
      frame=timeout=0;
      if(!api||w.closed||!windows.has(w))return;
      const library=inLibrary(w);
      const view=FTCompat.library(w);
      const current=library?FTCompat.element(w,view,"zotero-items-tree"):null;
      if(tree!==current){
        observer?.disconnect();tree=current;
        if(tree){
          rowsDirty=checkItems=true;
          observer=new w.MutationObserver(batch=>{
            // Observe rendered rows only. Our own badge updates must not cause more renders.
            if(batch.some(m=>m.type==="attributes"||[...m.addedNodes,...m.removedNodes].some(n=>
              n.nodeType===1&&!n.classList.contains("ftag-line")))){
              rowsDirty=true;queue(false);
            }
          });
          observer.observe(tree,{childList:true,subtree:true,attributes:true,attributeFilter:["id"]});
        }
      }
      if(tree&&rowsDirty){
        const checkAll=checkItems;
        rowsDirty=checkItems=false;
        for(const cell of tree.querySelectorAll(tagsCell)){
          const item=itemAt(w,cell);
          const previous=seen.get(cell);
          if(!checkAll&&previous&&previous.item===item&&
            (!previous.line||previous.line.parentNode===cell))continue;
          const list=listFor(item);
          const old=cell.querySelector(":scope > .ftag-line");
          if(old&&previous?.line===old&&previous.list===list)continue;
          old?.remove();
          seen.set(cell,{item,list,line:null});
          if(!list.length)continue;
          const line=paint(d,list,false);
          // Leave Style's coloured swatches, their click targets and alignment intact.
          for(const side of ["left","right"]){
            const offsets=[...cell.querySelectorAll(".tag-swatch")].map(s=>s.style[side])
              .filter(v=>v?.endsWith("em")).map(parseFloat).filter(Number.isFinite);
            if(offsets.length)line.style.setProperty("margin-"+side,(Math.max(...offsets)+1.2)+"em");
          }
          cell.append(line);seen.get(cell).line=line;
        }
      }

      ui.editor.reconcile();
      const pane=library?FTCompat.element(w,view,"zotero-item-pane"):
        d.getElementById(w.Zotero_Tabs.selectedID+"-context");
      if(!pane)return;
      // Zotero 7.0 originally rebuilt the info table for each selection and
      // had no custom row API. Watch only that pane and reuse its native layout.
      if(!infoID&&legacyPane!==pane){
        legacyObserver?.disconnect();
        legacyPane=pane;
        legacyObserver=new w.MutationObserver(batch=>{
          if(batch.some(m=>!m.target.closest?.(".ftag-legacy-row")&&
            (m.target.closest?.("#info-table")||[...m.addedNodes].some(n=>
              n.matches?.("item-box,info-box,#info-table")||n.querySelector?.("#info-table")))))queue(false);
        });
        legacyObserver.observe(pane,{subtree:true,childList:true});
      }
      if(!infoID){
        const box=pane.querySelector("item-box[data-pane='info'],info-box[data-pane='info']");
        const table=box?.querySelector("#info-table");
        if(!table)return;
        const existing=table.querySelector(".ftag-legacy-row");
        if(!api.eligible(box.item)){existing?.remove();return;}
        if(!existing){
          const row=element(d,"div","meta-row ftag-legacy-row");
          const label=element(d,"div","meta-label"),key=element(d,"label","key");
          key.textContent=api.t("文献标签","Paper tags");
          label.append(key);row.append(label,element(d,"div","meta-data"));
          table.prepend(row);
        }
      }
      for(const row of pane.querySelectorAll(infoID?rowSelector:".ftag-legacy-row")){
        if(infoID&&row.dataset.customRowId!==infoID)continue;
        const node=row.querySelector(".meta-data");
        if(!node)continue;
        const box=row.closest("info-box")||row.closest("item-box");
        const item=box?.item;
        const list=listFor(item);
        const editor=box?.editable!==false&&api.eligible(item)?ui.editor:null;
        const old=node.querySelector(":scope > .ftag-wrap");
        if(old&&!row.hidden&&seen.get(node)===list&&!!old.querySelector(".ftag-add,.ftag-edit")===!!editor)continue;
        old?.remove();
        node.classList.remove("ftag-info-active");
        if(row.hidden||!list.length&&!editor)continue;
        const expanded=owners.get(node)===item&&old?.hasAttribute("data-ft-expanded");
        node.append(paint(d,list,true,editor,expanded));owners.set(node,item);
        node.classList.add("ftag-info-active");seen.set(node,list);
      }
    }
    const ui=controls(w,queue);
    windows.set(w,{queue,flush(){rowsDirty=checkItems=true;flush();},layout(){
      for(const button of d.querySelectorAll(".ftag-condition[data-ft-condition]"))
        api.display.paint(button,button.dataset.ftCondition);
      this.flush();
    },filter:ui.filter,dispose(){
      ui.dispose();
      observer?.disconnect();
      legacyObserver?.disconnect();
      if(frame)w.cancelAnimationFrame(frame);
      if(timeout)w.clearTimeout(timeout);
      for(const n of d.querySelectorAll(".ftag-info-active"))n.classList.remove("ftag-info-active");
      for(const n of d.querySelectorAll(".ftag-line,.ftag-wrap,.ftag-legacy-row"))n.remove();
      style.remove();lang.remove();
    }});
    queue();
  }
  function dropView(w,view){
    const state=windows.get(w);
    state?.filter.drop(view);
    state?.queue();
  }
  function disconnect(w){
    const state=windows.get(w);windows.delete(w);
    if(state&&!w.closed)state.dispose();
  }
  function queue(rows=true){for(const state of windows.values())state.queue(rows);}
  function tabSelected(){
    for(const state of windows.values()){
      state.queue();
      state.filter.resume();
    }
  }
  function changed(){for(const state of windows.values()){state.queue();state.filter.invalidate();}}
  function layout(){for(const state of windows.values())state.layout();}
  function refresh(){
    if(infoID)Zotero.ItemPaneManager.refreshInfoRow(infoID);
    for(const state of windows.values()){
      state.flush();
      state.filter.invalidate();
    }
  }
  function start(id,hooks){
    api=hooks;
    for(const w of Zotero.getMainWindows())connect(w);
    infoID=Zotero.ItemPaneManager?.registerInfoRow?.({
      rowID:"paperTags",pluginID:id,label:{l10nID:"facettags-info-label"},
      // Only the fallback field is single-line. Chips still wrap in their own container.
      position:"start",multiline:false,nowrap:true,editable:false,
      onItemChange({item,setEnabled}){setEnabled(api.eligible(item));queue(false);},
      onGetData({item}){queue(false);return text(listFor(item))||api.t("暂无标签","No tags");}
    });
    columnID=FTCompat.column({
      dataKey:"inlineTags",pluginID:id,enabledTreeIDs:["main"],label:api.t("文献标签","Paper tags"),
      width:"162",zoteroPersist:["width","hidden","sortDirection"],
      dataProvider:item=>text(listFor(item)),
      renderCell(index,data,column,first,doc){
        // The initial 7.x renderer passes the owning tree but no document.
        if(!doc?.createElementNS)doc=this.domEl.ownerDocument;
        const cell=element(doc,"span","cell "+column.className);
        cell.style.display="flex";cell.style.alignItems="center";
        const view=this?.getRow?this:FTCompat.library(doc.defaultView)?.itemsView;
        const list=listFor(view?.getRow(index)?.ref);
        if(list.length)cell.append(paint(doc,list,false,null,false,view?.domEl?.closest("library-view")||undefined));else cell.textContent=data||"";
        return cell;
      }
    });
    refresh();
  }
  function stop(){
    for(const w of [...windows.keys()])disconnect(w);
    if(infoID)Zotero.ItemPaneManager.unregisterInfoRow(infoID);
    if(columnID)FTCompat.removeColumn(columnID);
    infoID=columnID=api=null;
  }
  return {start,stop,connect,disconnect,dropView,queue,changed,refresh,layout,labels,text,tabSelected};
})();
