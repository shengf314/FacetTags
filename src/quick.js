// SPDX-License-Identifier: MPL-2.0
// Read-only front page. Filing, saving, and any network requests stay in the manager.
function createQuickFind({w,dialog,t,h,div,btn,input,choose,size,scopeChange,update,go,manage,labels,clear}){
  const root=div(dialog,"quick");
  const tools=div(root,"qtools");
  const symbol=h(tools,"span","qglass");
  symbol.setAttribute("aria-hidden","true");
  const q=input(tools,"search",t("查题名、作者或标签，空格组合","Title, author or tags"));
  q.className="qinput";q.setAttribute("aria-label",t("检索文献","Find papers"));
  const scope=choose(tools,[["library",t("个人文库","Library")],["selection",t("已选","Selected")+" "+size]],t("文献范围","Scope"));
  scope.className="qscope";scope.hidden=!size;
  const manageBtn=btn(tools,t("管理","Manage"),manage,"qmanage");
  manageBtn.title=t("管理分类与标签","Manage filing and tags");
  const close=btn(tools,"×",()=>dialog.close(),"qx");
  close.setAttribute("aria-label",t("关闭","Close"));
  const filters=div(root,"qfilters");filters.hidden=true;
  const results=div(root,"qresults");
  results.setAttribute("role","list");results.setAttribute("aria-label",t("检索结果","Results"));
  const foot=div(root,"qfoot");
  const total=div(foot,"qcount");total.setAttribute("role","status");
  div(foot,"spacer");
  const previous=btn(foot,"‹",()=>turn(-1),"qpage");
  const counter=div(foot,"");
  const next=btn(foot,"›",()=>turn(1),"qpage");
  previous.setAttribute("aria-label",t("上一页","Previous"));
  next.setAttribute("aria-label",t("下一页","Next"));
  let index=0,buttons=[],rows=[],page=0,pages=0,tags=[],locked=false;
  const focus=()=>q.focus({preventScroll:true});
  const change=(s=q.value,values=tags,n=0)=>{index=0;update(s,values,n);};
  const turn=delta=>{change(q.value,tags,page+delta);focus();};
  function chooseIndex(i){
    if(i<0||i>=buttons.length)return;
    index=i;
    for(const [n,b] of buttons.entries()){
      b.parentNode.classList.toggle("qactive",n===index);
      b.setAttribute("aria-current",String(n===index));
    }
    const row=buttons[index].parentNode;
    if(row.offsetTop<results.scrollTop)results.scrollTop=row.offsetTop;
    if(row.offsetTop+row.offsetHeight>results.scrollTop+results.clientHeight)
      results.scrollTop=row.offsetTop+row.offsetHeight-results.clientHeight;
  }
  function chip(host,r,selected=false){
    const b=btn(host,r.label+(selected?"  ×":""),()=>{
      change(q.value,selected?tags.filter(tag=>tag!==r.tag):[...tags,r.tag]);focus();
    },"qtag");
    b.dataset.tone=selected?"active":r.tone;
    b.title=(selected?t("移除筛选","Remove filter"):t("同时包含","Also match"))+" · "+r.tag+
      (r.word?" · "+r.word:"");
    return b;
  }
  function render(state){
    rows=state.current;page=state.page;pages=state.pages;tags=state.selectedTags;
    if(q.value!==state.query)q.value=state.query;
    scope.value=state.personal?"library":"selection";
    filters.replaceChildren();filters.hidden=!tags.length;
    for(const tag of tags)chip(filters,{tag,label:tag.split("/").at(-1)},true);
    buttons=[];results.replaceChildren();results.scrollTop=0;
    if(!rows.length){
      const empty=div(results,"qempty");
      div(empty,"title",t("没有匹配的文献","No matching papers"));
      if(tags.length||q.value)btn(empty,t("清除筛选","Clear filters"),()=>{clear();focus();},"qmanage");
    }
    for(const r of rows){
      const line=div(results,"qrow");line.setAttribute("role","listitem");
      const title=r.meta.title||t("无题名","Untitled");
      const titleBtn=btn(line,title,()=>go(r),"qtitle");
      titleBtn.title=title+(r.citation?"\n"+r.citation:"");buttons.push(titleBtn);
      const sub=div(line,"qsub");
      const info=div(sub,"qbyline",r.byline||r.citation||"");
      info.title=r.citation||"";
      const chips=div(sub,"qchips");
      const terms=labels(r).filter(v=>!tags.includes(v.tag));
      const tokens=FTVocab.query(q.value);
      const matches=label=>tokens.some(s=>FTVocab.query(label).includes(s));
      if(tokens.length)terms.sort((a,b)=>Number(matches(b.label))-Number(matches(a.label)));
      for(const v of terms.slice(0,4))chip(chips,v);
    }
    total.textContent=state.count+t(" 篇"," results");
    counter.hidden=previous.hidden=next.hidden=pages<=1;
    counter.textContent=(page+1)+" / "+pages;
    previous.disabled=page===0;next.disabled=page+1>=pages;
    chooseIndex(0);
  }
  function pending(v){
    locked=v;
    manageBtn.disabled=scope.disabled=v;
    if(v)total.textContent=t("读取中…","Loading…");
  }
  function status(s){total.textContent=s;}
  scope.onchange=async()=>{
    if(locked)return;
    await scopeChange(scope.value==="library");focus();
  };
  q.oninput=()=>{if(!locked)change();};
  q.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229||locked)return;
    if(e.key==="Enter"&&rows[index]){e.preventDefault();buttons[index].click();return;}
    if(e.key==="Backspace"&&!q.value&&tags.length){e.preventDefault();change("",tags.slice(0,-1));return;}
    if(!["ArrowUp","ArrowDown"].includes(e.key)||!rows.length)return;
    e.preventDefault();
    const d=e.key==="ArrowUp"?-1:1;
    if(index+d===rows.length&&page+1<pages)turn(1);
    else if(index+d<0&&page>0){turn(-1);chooseIndex(rows.length-1);}
    else chooseIndex(index+d);
  };
  return {render,focus,pending,status,value:()=>q.value};
}
