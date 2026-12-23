// SPDX-License-Identifier: MPL-2.0
function openFacetPanel(w,items,app,searchLibrary=false){
  const d=w.document, t=app.t, pageSize=8;
  const libraryView=w.ZoteroPane.libraryView;
  if(d.getElementById("facet-tags"))return;
  function h(parent,name,cls="",text=""){
    const node=d.createElementNS("http://www.w3.org/1999/xhtml",name);
    if(cls)node.setAttribute("class",cls);
    if(text)node.textContent=text;
    if(parent)parent.appendChild(node);
    return node;
  }
  function div(p,c,s){return h(p,"div",c,s);}
  function btn(p,label,fn,cls=""){
    const b=h(p,"button",cls,label);b.type="button";
    b.addEventListener("click",async()=>{try{await fn();}catch(e){say(t("操作失败，请检查设置","Could not complete this action"),true);}});
    return b;
  }
  function input(p,type,placeholder="",value=""){
    const e=h(p,"input");e.type=type;e.value=value;e.placeholder=placeholder;
    e.setAttribute("aria-label",placeholder);e.setAttribute("autocomplete","off");return e;
  }
  function toggle(p,label,value,cls="check"){
    const l=h(p,"label",cls),c=input(l,"checkbox",label);
    c.checked=value;h(l,"span","",label);return c;
  }
  function choose(p,opts,label){
    const e=h(p,"select");e.setAttribute("aria-label",label);
    for(const [v,text] of opts){const o=h(e,"option","",text);o.value=v;}
    return e;
  }
  let closed=false,busy=false,task=null,rows=[],page=0,current=[],personal=false;
  let filing=true,filtered=[],classFilter="",selectedTags=[],finding=true,expanded=false,refreshNeeded=false;
  const dialog=h(d.documentElement,"dialog");dialog.id="facet-tags";
  dialog.setAttribute("aria-label","FacetTags");
  h(dialog,"style","",FT_CSS);
  const top=div(dialog,"bar");
  const back=btn(top,t("‹ 检索","‹ Find"),()=>showFind(true),"qmanage");
  const tabs=div(top,"ft-modes");
  const modes=[t("文献分类","Classify"),t("标签","Tags")].map((name,i)=>btn(tabs,name,()=>{
    filing=i===0;filter.value="all";page=0;say("");paint();
  },"ft-mode"));
  div(top,"spacer");
  const scope=choose(top,[["selection",t("已选 ","Selected ")+items.length+t(" 篇","")],["library",t("个人文库","My Library")]],t("范围","Scope"));
  scope.className="scope";scope.hidden=!items.length;
  scope.onchange=async()=>{
    const all=scope.value==="library";
    try{await run(async()=>{
      const source=all?await app.all():items;
      if(all&&source.length>2000&&!w.confirm(t("扫描超过 2000 篇文献？","Scan over 2,000 items?")))return;
      say("");load(source,all);
    });}catch{say(t("读取文献失败","Could not load papers"),true);}
    finally{scope.value=personal?"library":"selection";}
  };
  btn(top,t("设置","Settings"),()=>FTSettings.open(),"qmanage");
  const close=btn(top,"×",()=>dialog.close(),"qx");
  close.setAttribute("aria-label",t("关闭","Close"));
  const tools=div(dialog,"toolbar");
  const search=div(tools,"actions");
  const query=input(search,"search",t("搜索题名、作者或标签","Search titles, authors or tags"));query.className="search";
  const more=btn(search,t("筛选","Filters"),()=>{expanded=!expanded;paint();},"qmanage");
  const clear=btn(search,t("清除","Clear"),resetFilters,"qmanage");
  const options=div(tools,"actions refinements");
  const filter=choose(options,[["all",t("全部状态","All statuses")],["new",""],["none",t("待判断","Unclassified")],["manual",""]],t("状态","Filter"));
  const cls=choose(options,[],t("分类","Category"));
  const facet=choose(options,[],t("标签","Tag filter"));
  const only=toggle(options,t("仅已保存","Saved tags only"),false);
  const badges=div(tools,"actions picked");
  const review=div(dialog,"inner"),list=div(review,"");
  const bottom=div(dialog,"bar foot");
  const msg=div(bottom,"msg");msg.setAttribute("role","status");
  const stats=div(bottom,"muted stats");
  const pager=div(bottom,"actions pages");
  const prev=btn(pager,"‹",()=>{page--;paint();},"qpage");
  prev.setAttribute("aria-label",t("上一页","Previous"));
  const index=div(pager,"muted");
  const next=btn(pager,"›",()=>{page++;paint();},"qpage");
  next.setAttribute("aria-label",t("下一页","Next"));
  const bulk=btn(bottom,"",()=>setChosen(!allChecked()),"qmanage");
  div(bottom,"spacer");
  const localPDF=btn(bottom,t("补查 PDF","Check PDFs"),()=>supplement("pdf"),"qmanage");
  localPDF.title=t("读取本页文献的本地 PDF","Check local PDFs on this page");
  const ask=btn(bottom,t("模型建议","Ask model"),()=>supplement("ai"),"qmanage");
  const undo=btn(bottom,t("撤销","Undo"),()=>write(true),"qmanage");
  undo.title=t("撤销上次手动写入的标签","Undo the last manual tag batch");
  const cancel=btn(bottom,t("停止","Stop"),()=>{if(task){task.stop=true;task.ctrl?.abort();}});
  cancel.hidden=true;
  const apply=btn(bottom,"",()=>filing?file():write(false),"primary");
  function say(text,warn=false){
    msg.textContent=text;msg.classList.toggle("warn",warn);
    if(warn&&finding)quick.status(text);
  }
  function cleanup(){
    if(closed)return;
    closed=true;
    if(task){task.stop=true;task.ctrl?.abort();}
    w.removeEventListener("unload",cleanup);
    app.panels.delete(cleanup);dialog.remove();
  }
  cleanup.settingsChanged=name=>{
    if(closed)return;
    if(name==="rules"||name==="preview"||name==="adaptive"){
      if(busy){refreshNeeded=true;return;}
      load(sourceItems,personal,query.value);
    }else if(!busy)paint();
  };
  app.panels.add(cleanup);w.addEventListener("unload",cleanup,{once:true});
  dialog.addEventListener("close",cleanup,{once:true});
  function allChecked(){
    return filtered.every(r=>filing?!r.classification.name||r.classification.chosen:
      r.hits.every(h=>h.picked||!h.defaultPick));
  }
  function setChosen(value){
    for(const r of filtered){
      if(filing)r.classification.chosen=value&&!!r.classification.name;
      else for(const hit of r.hits)hit.picked=value&&!!hit.defaultPick;
    }
    paint();
  }
  function count(){
    const total=filtered.reduce((sum,r)=>sum+r.hits.filter(a=>a.picked).length,0);
    const files=filtered.filter(r=>r.classification.chosen&&r.classification.name).length;
    const number=filing?files:total;
    apply.disabled=busy||!number;
    apply.textContent=(filing?t("确认归档","File"):t("写入标签","Apply tags"))+(number>1?" · "+number:"");
    undo.hidden=busy||filing||!app.undoCount();
    localPDF.hidden=busy||filing||!current.length;
    ask.hidden=localPDF.hidden||!FTSettings.model();
    bulk.hidden=busy||filtered.length<2||!filtered.some(r=>filing?r.classification.name:r.hits.length);
    bulk.textContent=allChecked()?t("取消全选","Uncheck all"):(filing?t("全选","Check all"):t("勾选建议","Check defaults"));
    return total;
  }
  function resetFilters(){
    query.value="";filter.value="all";only.checked=false;classFilter="";selectedTags=[];page=0;expanded=false;paint();
  }
  function pick(e,value,text){const o=h(e,"option","",text);o.value=value;}
  cls.onchange=()=>{classFilter=cls.value;page=0;paint();};
  facet.onchange=()=>{if(facet.value)selectedTags.push(facet.value);page=0;paint();};
  only.onchange=()=>{page=0;paint();};
  const deeper=()=>app.pref("topics",true);
  async function go(row){
    if(closed||busy)return;
    if(libraryView&&!libraryView.loaded)return;
    const ok=await w.ZoteroPane.selectItem(row.id,{inLibraryRoot:true,libraryView});
    if(ok!==false){dialog.close();cleanup();}else say(t("条目不可用","Item unavailable"),true);
  }
  function locate(p,row){
    const title=btn(p,row.meta.title||t("无题名","Untitled"),()=>go(row),"paper-title");
    title.title=t("定位到文献","Locate paper")+(row.citation?"\n"+row.citation:"");
    if(row.byline)div(p,"muted citation",row.byline);
  }
  function checkChip(p,hit,isTopic,change){
    const short=FT.safeTag(hit.tag)?hit.tag.split("/")[1]:hit.tag;
    const c=toggle(p,short,hit.picked,"chip"+(isTopic?" topic":""));
    const source=hit.field==="title"?t("题名","Title"):hit.field==="abstract"?t("摘要","Abstract"):hit.field;
    const provenance=hit.merged?t("合并词","Merged term"):hit.learned?t("文库自学 · "+hit.support+" 篇","Learned from "+hit.support+" papers"):"";
    c.parentNode.title=[hit.tag,provenance,source,hit.word].filter(Boolean).join(" · ");
    c.onchange=()=>change(c);
  }
  function renderClass(card,row){
    const c=row.classification;
    const line=div(card,"actions assignment");
    const marked=toggle(line,t("归档","File"),c.chosen);
    marked.disabled=!c.name;
    marked.onchange=()=>{c.chosen=marked.checked;count();};
    const opts=[["",t("选择分类","Choose category")],...app.categories().map(n=>[n,n])];
    if(c.suggested&&!opts.some(([key])=>key===c.suggested))
      opts.push([c.suggested,t("文库自学 · ","Learned · ")+c.suggested]);
    const dest=choose(line,opts,t("主分类","Category"));dest.value=c.name;
    dest.onchange=()=>{c.name=dest.value;c.chosen=!!c.name;c.manual=true;paint();};
    const option=c.options.find(o=>o.name===c.name);
    if(option)dest.title=option.field==="title"?t("题名","Title")+" · "+option.word:t("摘要","Abstract")+" · "+option.word;
    if(!deeper()||!c.name)return;
    const fixed=[...new Set(row.meta.tags.filter(s=>FT.safeTag(s)&&FT.isTopic(s)))].slice(0,2);
    for(const tag of fixed)div(line,"muted",tag.split("/")[1]).title=tag;
    for(const hit of row.hits.filter(x=>x.topic))checkChip(line,hit,true,box=>{
      if(box.checked&&fixed.length+row.hits.filter(x=>x.topic&&x.picked).length>=2){
        box.checked=false;say(t("每篇最多两个问题目录","Up to two topic folders"),true);return;
      }
      hit.picked=box.checked;count();
    });
  }
  function paint(){
    modes.forEach((b,i)=>b.setAttribute("aria-pressed",String(filing===(i===0))));
    const q=FTVocab.query(query.value);
    filter.options[1].textContent=filing?t("有建议主类","Suggested category"):t("有新建议","With suggestions");
    filter.options[3].textContent=filing?t("已勾选归档","Selected for filing"):t("已勾选标签","Checked tags");
    const classes=new Map();
    for(const r of rows){const n=r.classification.name||"*";classes.set(n,(classes.get(n)||0)+1);}
    cls.replaceChildren();pick(cls,"",t("全部主类","All categories")+" ("+rows.length+")");
    for(const [name,n] of [...classes].sort((a,b)=>b[1]-a[1]))pick(cls,name,(name==="*"?t("待判断","Unclassified"):name)+" ("+n+")");
    if(!classes.has(classFilter))classFilter="";
    cls.value=classFilter;
    const pool=rows.filter(r=>{
      if(classFilter&&classFilter!==(r.classification.name||"*"))return false;
      if(filter.value==="new"&&!(filing?r.classification.name:r.hits.length))return false;
      if(filter.value==="none"&&(filing?r.classification.name:r.hits.length||r.meta.tags.some(FT.safeTag)))return false;
      if(filter.value==="manual"&&!(filing?r.classification.chosen:r.hits.some(a=>a.picked)))return false;
      return app.search(r,q);
    });
    const {match,counts}=finding&&!selectedTags.length?{match:pool,counts:[]}:FTVocab.facets(pool,selectedTags,only.checked,app.resolveTag);
    filtered=match;
    const pages=Math.ceil(match.length/pageSize);
    page=Math.max(0,Math.min(pages-1,page));
    current=match.slice(page*pageSize,page*pageSize+pageSize);
    if(finding){
      quick.render({current,page,pages,selectedTags,personal,query:query.value,count:match.length});
      return;
    }
    facet.replaceChildren();pick(facet,"",t("＋ 组合标签","＋ Add filter"));
    for(const [tag,n] of counts)pick(facet,tag,tag+" ("+n+")");
    scope.value=personal?"library":"selection";
    const active=!!(query.value||selectedTags.length||classFilter||filter.value!=="all"||only.checked);
    tools.hidden=rows.length<2&&!active;
    clear.hidden=!active;
    options.hidden=!expanded;badges.hidden=!selectedTags.length;
    more.setAttribute("aria-expanded",String(expanded));
    more.classList.toggle("active",expanded||!!classFilter||filter.value!=="all"||only.checked);
    badges.replaceChildren();
    for(const label of selectedTags)btn(badges,label+" ×",()=>{selectedTags=selectedTags.filter(x=>x!==label);page=0;paint();},"qtag");
    stats.hidden=rows.length<2;stats.textContent=match.length+t(" 篇"," papers");
    pager.hidden=pages<=1;
    prev.disabled=page===0;next.disabled=page+1>=pages;
    index.textContent=(page+1)+" / "+pages;
    dialog.classList.toggle("single",rows.length<=1);
    list.replaceChildren();
    if(!current.length)div(list,"qempty",rows.length?t("没有匹配项","No results"):t("暂无文献","No items"));
    for(const row of current){
      const card=div(list,"card");
      locate(card,row);
      if(filing){renderClass(card,row);continue;}
      if(row.meta.tags.length)div(card,"muted existing",t("已保存　","Saved  ")+row.meta.tags.join("  ·  "));
      if(!row.hits.length)div(card,"muted existing",t("没有新建议","No new suggestions"));
      else{
        const chips=div(card,"chips");
        for(const isTopic of [true,false])for(const hit of row.hits.filter(a=>a.topic===isTopic)){
          checkChip(chips,hit,isTopic,c=>{hit.picked=c.checked;count();});
        }
      }
    }
    review.scrollTop=0;count();
  }
  query.addEventListener("input",()=>{page=0;paint();});
  filter.addEventListener("change",()=>{page=0;paint();});
  let sourceItems=items;
  function load(source,all,keepQuery=""){
    sourceItems=source;personal=all;expanded=false;
    const next=[];
    let missing=0;
    for(const x of source){
      try{if(app.eligible(x))next.push(app.snapshot(x));}catch{missing++;}
    }
    rows=next;page=0;filter.value="all";query.value=keepQuery;classFilter="";selectedTags=[];only.checked=false;
    for(const r of rows)for(const hit of r.hits)hit.defaultPick=hit.picked;
    if(missing)say(t("跳过未加载条目 ","Skipped unloaded items ")+missing,true);
    paint();
  }
  async function file(){
    const selected=filtered.filter(r=>r.classification.chosen&&r.classification.name);
    const paths=new Set(selected.flatMap(r=>FTVocab.plan(r,deeper()).map(p=>p.join(" / "))));
    const brief=[...paths].slice(0,10).join("\n")+(paths.size>10?"\n…":"");
    if(!selected.length||!w.confirm(t("将 "+selected.length+" 篇文献归档到以下目录？","File "+selected.length+" items under FacetTags?")+"\n\n"+brief))return;
    await run(async()=>{
      const r=await app.fileRows(selected,deeper());
      if(!r.failed)for(const row of selected)row.classification.chosen=false;
      paint();say(t("已归档 ","Filed ")+r.written+t(" · 已在目录或跳过 "," · Existing/skipped ")+r.skipped+t(" · 失败 "," · Failed ")+r.failed,!!r.failed);
    });
  }
  async function run(fn,canStop=false){
    if(busy||closed)return;
    busy=true;task={stop:false};cancel.hidden=!canStop;
    for(const e of [review,tools,top,pager])e.inert=true;
    count();
    try{await fn(task);}
    finally{
      busy=false;task=null;cancel.hidden=true;
      for(const e of [review,tools,top,pager])e.inert=false;
      if(refreshNeeded&&!closed){refreshNeeded=false;load(sourceItems,personal,query.value);}
      count();
    }
  }
  async function write(revert){
    const papers=filtered.filter(r=>r.hits.some(a=>a.picked)).length;
    const prompt=revert?t("撤销上一次手动添加的标签？后续发生变化的条目会跳过。","Undo last manual additions? Changed items will be skipped."):
      t("向筛选结果中 "+papers+" 篇文献追加 "+count()+" 个标签？包含结果的所有页。","Add "+count()+" tags to "+papers+" items across filtered pages?");
    if(!w.confirm(prompt))return;
    await run(async()=>{
      say(t("正在保存…","Saving…"));
      const result=await (revert?app.undo():app.write(filtered));
      await load(personal?await app.all():items,personal);
      for(const r of rows)for(const h of r.hits)h.picked=false;
      paint();
      say(t("变更 ","Changes ")+result.count+t(" · 跳过 "," · Skipped ")+result.skipped+t(" · 失败 "," · Failed ")+result.failed,!!result.failed);
    });
  }

  async function supplement(kind){
    const remote=kind==="ai";
    const config=remote?FTSettings.model():null;
    const key={value:""};
    if(remote){
      if(!config){FTSettings.open();return;}
      const prompt=t("向以下服务发送本页 "+current.length+" 篇论文的题名、摘要和词表标签名？",
        "Send titles, abstracts and vocabulary for "+current.length+" papers to this service?")+"\n"+config.url+"\n"+config.name;
      if(config.askKey){
        if(!Services.prompt.promptPassword(w,"FacetTags",prompt+"\n\nAPI Key",key,null,{}))return;
      }else if(!w.confirm(prompt))return;
    }
    const scopeRows=current.slice();
    try{await run(async job=>{
      let failed=0,completed=0,extra=0,issue="";
      for(const row of scopeRows){
        if(job.stop||closed)break;
        say((remote?"AI":"PDF")+"  "+(completed+failed+1)+" / "+scopeRows.length);
        const n=row.hits.length;
        try{
          if(remote){
            job.ctrl=new w.AbortController();
            const timeout=setTimeout(()=>job.ctrl.abort(),90000);
            try{await app.ai(row,config.url,config.name,key.value.trim(),job.ctrl.signal);}
            finally{clearTimeout(timeout);}
          }else if(!await app.pdf(row)){failed++;continue;}
          extra+=row.hits.length-n;completed++;
        }catch(e){
          failed++;
          if(remote){issue=/^HTTP \d{3}$/.test(e.message)?e.message:t("连接或输出异常","Connection or output error");break;}
        }
      }
      if(!closed){
        paint();
        say(t("新增待选 ","New unchecked ")+extra+t(" · 无可用文本或失败 "," · Unavailable/failed ")+failed+" "+issue,!!failed);
      }
    },true);}finally{key.value="";}
  }
  const quick=createQuickFind({w,dialog,t,h,div,btn,input,choose,size:items.length,
    scopeChange:chooseScope,manage:()=>showFind(false),go,labels:app.badges,clear:resetFilters,
    update:(s,tags,n)=>{query.value=s;selectedTags=tags;page=n;paint();}});
  async function chooseScope(all){
    const keep=quick.value();
    quick.pending(true);
    try{
      const source=all?await app.all():items;
      if(closed)return;
      if(all&&source.length>2000&&!w.confirm(t("全库超过 2000 篇，继续读取？","Load over 2,000 items?"))){
        load(items,false,keep);return;
      }
      load(source,all,quick.value());
    }catch(e){
      if(!closed){load(items,false,keep);say(t("读取失败，已返回当前选择","Could not load library"),true);}
    }finally{quick.pending(false);}
  }
  function showFind(show){
    finding=show;
    dialog.classList.toggle("finding",show);
    if(show){
      classFilter="";only.checked=false;filter.value="all";
      paint();quick.focus();
    }else{
      paint();(tools.hidden?modes[filing?0:1]:query).focus();
    }
  }
  dialog.classList.add("finding");
  dialog.showModal();quick.focus();
  if(!searchLibrary&&items.length){load(items,false);showFind(false);}
  else chooseScope(true);
}
