// SPDX-License-Identifier: MPL-2.0
// Inline editor for one tag on one paper. Input is kept separate from the
// native read-only Info value and never mutates a vocabulary or global tag.
const FTEditor=(()=>{
  function resolve(raw,old,known){
    const value=raw.trim().normalize("NFC");
    if(old&&value===old.label)return old.tag;
    if(!value||value.includes("/"))return value;
    // Only expand a unique literal short name. Never reinterpret free text,
    // ambiguous names, or a differently cased element symbol.
    const candidates=[...known].filter(tag=>tag.split("/")[1]===value);
    return candidates.length===1?candidates[0]:value;
  }
  // Only used when no controlled term matched. Keep a short, verbatim title
  // clue, with an identifiable source. Never use this for automatic writes.
  function clue(title,abstract=""){
    const text=String(title||"").replace(/<\/?[a-z][^<>]*>/gi," ").replace(/\s+/g," ").trim();
    const tokens=text.match(/[\p{L}\p{N}]+(?:[-‐‑][\p{L}\p{N}]+)*/gu)||[];
    const stop=/^(the|and|via|for|with|from|how|what|new|novel|study|studies|review|overview|results|methods?|analysis|effect|effects|towards?|based|approach|research|using|use|through|into|under|between|this|these|that|are|was|were|can|has|have|our|its|modeling|investigation|understanding|decoding|exploring|design|development|enhanced|improved|high|low|role|first|evidence|pdf|doi|untitled|abstract|supplementary|information|data|title|article|paper|document|supporting|enables?|accelerates?)$/i;
    const words=tokens.filter(x=>/^[a-zA-Z]/.test(x));
    const caps=words.filter(x=>/^[A-Z]{2,9}(?:[\d-]+\w*)?$/.test(x)&&!stop.test(x));
    if(caps.length&&words.some(x=>/[a-z]/.test(x)))return caps[0];
    const formula=text.split(/[^A-Za-z0-9₀-₉]+/u).find(x=>/^(?:[A-Z][a-z]?[xyz]?[0-9₀-₉]*){2,6}[0-9₀-₉]+$/.test(x));
    if(formula)return formula;
    for(const part of text.split(/[，。：、；:;（）()!?]/u)){
      for(const phrase of part.split(/及其|的|与|和|及|基于|一种|关于|研究|分析|探讨|对于|中的|对|在|通过|[^\u4e00-\u9fff]+/u)){
        if(phrase.length>=3&&phrase.length<=8&&!/^(未命名|无标题|综述|新方法|补充材料|实验结果)$/.test(phrase))return phrase;
      }
    }
    const ok=x=>x&&/^[A-Za-z]{3,16}(?:[-‐‑][A-Za-z]{2,12})?$/.test(x)&&!stop.test(x);
    const evidence=FT.canon(abstract);
    let best="",score=0;
    for(const part of text.split(/[,;:()[\].!?]/)){
      const seq=part.replace(/[-‐‑](guided|based|driven|assisted)\b/gi," $1").trim().split(/\s+/);
      for(let i=0;i<seq.length-1;i++){
        const phrase=seq[i]+" "+seq[i+1];
        if(!ok(seq[i])||!ok(seq[i+1])||phrase.length>28)continue;
        if(/^(?:guided|driven|assisted|tuning)$/i.test(seq[i])||
           /(?:al|ic|ive|ous|ary|ful|ant|ent|ly|ed|ing|guided|driven)$/i.test(seq[i+1])&&!/ment$/i.test(seq[i+1]))continue;
        const rank=1+Number(!ok(seq[i+2]))+3*Number(evidence.includes(FT.canon(phrase)))+
          2*Number(/^(guided|driven|based|assisted)$/i.test(seq[i+2]))+
          2*Number(/(?:ity|ment|tion|ance|ness|ies|sis|ides?|model|framework|therapy|system|network|policy|learning)$/i.test(seq[i+1]));
        if(rank>score){score=rank;best=phrase;}
      }
    }
    return best;
  }
  function create(w,{element,t,beginEdit,select,listFor,dismiss}){
    const d=w.document;
    let pending=null,active=null;
    function cancelClick(){
      if(pending)w.clearTimeout(pending.timer);
      pending=null;
    }
    function cancel(){
      const a=active;
      active=null;
      if(!a)return;
      if(a.wrapper.isConnected)a.wrapper.replaceWith(a.chip);
    }
    function edit(chip){
      cancelClick();
      const box=(chip.closest("info-box")||chip.closest("item-box")),item=box?.item;
      if(!item||box.editable===false)return;
      const original=chip.dataset.ftTag;
      const edit=beginEdit(item,original);
      if(!edit)return;
      cancel();
      const wrapper=element(d,"span","ftag-edit");
      const input=element(d,"input","ftag-input");
      const save=element(d,"button","ftag-ok");
      const a=active={chip,wrapper,box,item};
      input.type="text";input.autocomplete="off";input.spellcheck=false;
      input.placeholder=t("新标签","New tag");
      input.setAttribute("aria-label",original?t("编辑文献标签","Edit paper tag"):t("新增文献标签","New paper tag"));
      input.value=edit.label;
      input.title=t("回车保存，Esc 取消","Enter to save, Esc to cancel");
      save.type="button";save.textContent="✓";save.title=t("保存到这篇文献","Save to this paper");
      save.setAttribute("aria-label",save.title);
      save.tabIndex=-1;
      save.addEventListener("mousedown",e=>e.preventDefault());
      function resize(){input.size=Math.min(18,Math.max(7,Array.from(input.value).reduce((n,c)=>n+(c.charCodeAt(0)>255?2:1),1)));}
      resize();
      input.addEventListener("input",resize);
      async function commit(){
        if(active!==a||input.readOnly||!wrapper.isConnected||box.item!==item)return;
        if(!input.value.trim()){cancel();return;}
        input.readOnly=true;
        try{
          await edit.save(input.value);
          if(active===a)cancel();
        }catch(err){
          if(active!==a)return;
          input.readOnly=false;
          if(!err.userMessage)Zotero.logError(err);
          w.alert(err.userMessage||t("未能保存标签，请检查文献后重试。","Could not save the tag. Check the paper and try again."));
          if(wrapper.isConnected){input.focus();input.select();}
        }
      }
      save.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();commit();});
      for(const type of ["keydown","keypress","keyup"])input.addEventListener(type,e=>{
        e.stopPropagation();
        if(type!=="keydown"||e.isComposing||e.keyCode===229||e.repeat)return;
        if(e.key==="Enter"){e.preventDefault();commit();}
        if(e.key==="Escape"){e.preventDefault();cancel();}
      });
      input.addEventListener("blur",()=>{if(active===a&&!input.readOnly)cancel();});
      wrapper.append(input,save);
      chip.replaceWith(wrapper);
      input.focus();input.select();
    }
    function click(chip,e,item){
      const box=chip.closest("info-box")||chip.closest("item-box");
      const tag=chip.dataset.ftTag,tab=w.Zotero_Tabs?.selectedID;
      if(e.type==="dblclick"||e.key==="F2"||e.type==="click"&&pending?.box===box&&
         pending?.item===item&&pending?.tag===tag&&pending?.tab===tab){
        edit(chip);return;
      }
      if(e.type!=="click"||e.detail>1)return;
      cancelClick();
      // Only defer a single click in the editable Info pane. The list is immediate.
      const timer=w.setTimeout(()=>{
        pending=null;
        if(!box||box.item!==item||w.Zotero_Tabs?.selectedID!==tab)return;
        // A vocabulary refresh may replace the badges during double-click detection.
        // Only accept a replacement still shown for this exact paper, pane and tag.
        const current=chip.isConnected?chip:box.isConnected&&
          [...box.querySelectorAll(".ftag-wrap .ftag-chip")].find(n=>n.dataset.ftTag===tag);
        if(current&&current.dataset.ftTag===tag&&
           (current.closest("info-box")||current.closest("item-box"))===box)select(current,item);
      },500);
      pending={timer,box,item,tag,tab};
    }
    function addButton(out){
      const add=element(d,"button","ftag-add");
      add.type="button";add.textContent="＋";
      add.title=t("为这篇文献新增标签","Add a tag to this paper");
      add.setAttribute("aria-label",add.title);
      add.addEventListener("click",e=>{e.stopPropagation();e.preventDefault();edit(add);});
      out.append(add);
    }
    function removable(chip,r,list){
      const slot=element(d,"span","ftag-slot");
      const remove=element(d,"button","ftag-dismiss");
      remove.type="button";remove.textContent="×";
      remove.title=t("移除「"+r.label+"」，这篇文献不再自动生成",
        "Remove “"+r.label+"” and stop suggesting it for this paper");
      remove.setAttribute("aria-label",remove.title);
      // Keep this a sibling of the filter target, not part of its text or click area.
      for(const type of ["mousedown","mouseup","dblclick","keydown","keyup","keypress"]){
        remove.addEventListener(type,e=>{
          e.stopPropagation();
          if(type==="mousedown"){cancelClick();e.preventDefault();}
        });
      }
      remove.addEventListener("click",async e=>{
        e.stopPropagation();e.preventDefault();cancelClick();
        if(e.detail>1||remove.disabled||!slot.isConnected)return;
        const box=(slot.closest("info-box")||slot.closest("item-box")),item=box?.item;
        if(!item||box.editable===false||listFor(item)!==list)return;
        remove.disabled=true;
        try{await dismiss(item,r.tag);}
        catch(err){
          Zotero.logError(err);
          w.alert(t("未能移除这个标签，请重试。","Could not remove this tag. Please try again."));
        }finally{remove.disabled=false;}
      });
      slot.append(chip,remove);
      return slot;
    }
    function reconcile(){
      if(active&&(!active.wrapper.isConnected||active.box.item!==active.item))cancel();
    }
    return {click,addButton,removable,reconcile,cancelClick,dispose(){cancelClick();cancel();}};
  }
  return {create,resolve,clue};
})();
