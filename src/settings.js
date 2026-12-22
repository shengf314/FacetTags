// SPDX-License-Identifier: MPL-2.0
const FTSettings=(()=>{
  const paneID="facettags-preferences";
  const html="http://www.w3.org/1999/xhtml";
  let app;
  const endpoints={local:"http://127.0.0.1:11434/v1",cloud:"https://api.openai.com/v1"};
  function model(){
    const mode=app.pref("provider","off");
    const base=app.pref("serviceURL",""),name=app.pref("modelID","").trim();
    if(!Object.hasOwn(endpoints,mode)||!name)return null;
    try{return {mode,base,name,url:FT.endpoint(base,mode),askKey:app.pref("askKey",mode==="cloud")};}
    catch{return null;}
  }
  function saveModel(mode,base,name,askKey){
    if(mode!=="off"){
      if(!Object.hasOwn(endpoints,mode)||!name.trim())throw Error("model");
      FT.endpoint(base,mode);
      Zotero.Prefs.set("facettags.serviceURL",base.trim());
      Zotero.Prefs.set("facettags.modelID",name.trim());
      Zotero.Prefs.set("facettags.askKey",!!askKey);
    }
    Zotero.Prefs.set("facettags.provider",mode);
    app.settingsChanged("model");
  }
  function mount(root){
    if(!app||root.childElementCount)return;
    const d=root.ownerDocument,w=d.defaultView,t=app.t;
    function el(p,tag,cls="",text=""){
      const n=d.createElementNS(html,tag);
      if(cls)n.className="ft-pref-"+cls;
      if(text)n.textContent=text;
      p.append(n);return n;
    }
    function toggle(p,label,value){
      const box=el(p,"label","toggle");
      const n=el(box,"input");n.type="checkbox";n.checked=value;
      el(box,"span","",label);return n;
    }
    function field(p,hint,value=""){
      const n=el(p,"input");n.type="text";n.placeholder=hint;n.value=value;
      n.setAttribute("aria-label",hint);n.autocomplete="off";return n;
    }
    function select(p,label,options){
      const n=el(p,"select");n.setAttribute("aria-label",label);
      for(const [v,s] of options)el(n,"option","",s).value=v;
      return n;
    }
    function section(parent,label,value=""){
      const details=el(parent,"details"),summary=el(details,"summary","",label);
      const badge=el(summary,"span","badge",value);
      return {details,badge,body:el(details,"div","group")};
    }
    function status(p){
      const n=el(p,"div","status");n.setAttribute("role","status");
      return (s,warn=false)=>{n.textContent=s;n.toggleAttribute("data-error",warn);};
    }
    function button(p,label,run,say,primary=false){
      const b=el(p,"button",primary?"primary":"",label);
      b.type="button";
      b.addEventListener("click",async()=>{
        b.disabled=true;
        try{await run();}
        catch(err){say(t("请检查输入或文件格式","Check the input or file format")+(err.message?.startsWith("#")?" "+err.message:""),true);}
        finally{b.disabled=false;}
      });
      return b;
    }
    const note=(p,text)=>el(p,"p","note",text);
    const group=el(root,"div","group");
    el(group,"h2","",t("显示与归档","Display and filing"));
    const cap=el(group,"label","toggle");
    const limitTitle=t("优先显示的标签数","Visible tags per paper");
    el(cap,"span","",limitTitle);
    const countChoice=select(cap,limitTitle,Array.from({length:8},(_,i)=>[String(i+1),String(i+1)]));
    countChoice.dataset.option="visibleTags";
    countChoice.value=String(app.display.limit);
    countChoice.onchange=()=>app.display.setLimit(Number(countChoice.value));
    note(group,t("在右侧信息栏拖动标签调整本篇顺序，右键选颜色或设为全库优先。展开可查看其余标签。",
      "Drag tags in Info to reorder this paper. Right-click for color or library priority. Expand to see all tags."));
    for(const [key,label,confirm] of [
      ["preview",t("在列表和信息栏显示建议标签","Show suggested tags in the list and Info pane")],
      ["fastSelection",t("优先显示选中行","Highlight the selected row first")],
      ["topics",t("按研究问题建立二级目录","Create subcollections for research topics")],
      ["auto",t("自动写入题名命中的标签","Automatically save tags matched in the title"),
        t("为以后新增或更新的文献自动写入题名标签？","Automatically add title tags on future imports and metadata changes?")],
      ["filing",t("自动归档到 FacetTags 目录","Automatically file papers under FacetTags"),
        t("为以后新增或更新的文献自动创建分类目录并归档？","Automatically create collections and file future imports and updates?")]
    ]){
      const check=toggle(group,label,app.option(key));check.dataset.option=key;
      if(key==="preview")check.parentElement.title=t("按题名和摘要在本机生成建议。无需写入即可点击筛选。","Preview local title and abstract matches. Click to filter without saving.");
      if(key==="fastSelection")check.parentElement.title=t("单击文献时先移动选中条，再刷新右侧信息。编辑与多选保持原有行为。","Highlight the clicked paper before updating Info. Editing and multiple selections are unchanged.");
      if(key==="auto")check.parentElement.title=t("把新增或更新文献的题名匹配保存为 Zotero 原生标签，可用于左下角筛选和同步。","Save title matches on new or updated papers as native Zotero tags for the tag selector and sync.");
      check.onchange=()=>{
        if(confirm&&check.checked&&!w.confirm(confirm)){check.checked=false;return;}
        app.setOption(key,check.checked);
      };
    }
    const local=section(root,t("自适应词表","Adaptive vocabulary"));
    const adapt=toggle(local.body,t("离线学习个人文库中的高频术语","Learn recurring terms from My Library offline"),app.option("adaptive"));
    adapt.dataset.option="adaptive";
    const reviewBox=section(local.body,t("建议合并","Suggested merges"));
    const reviewHint=el(reviewBox.body,"div","note",t("点选要保留的名称，其他写法仍可搜索。","Choose a name to keep. Other spellings stay searchable."));
    const drafts=new Map();
    const recommendList=el(reviewBox.body,"div","recommendations");
    let lastReview=-1,openedReview=false,reviewLimit=3;
    note(local.body,t("点词可编辑或合并，数字表示支持篇数。点 × 在整个个人文库停用该词。已保存的标签保留原样。",
      "Select terms to edit or merge. Counts show supporting papers. × stops suggestions across My Library. Saved tags stay unchanged."));
    const learned=el(local.body,"div","out");
    learned.classList.add("ft-pref-learned");
    const toolsLocal=el(local.body,"div","buttons");
    const compose=el(local.body,"div","compose");
    compose.hidden=true;
    const fields=el(compose,"div","fields");
    el(fields,"span","",t("统一名称","Preferred name"));
    const canonical=field(fields,t("如 层状氧化物","e.g. Layered oxide"));
    canonical.dataset.ft="preferred";
    el(fields,"span","",t("其他写法","Other spellings"));
    const variants=field(fields,t("多个词用 | 分隔","Separate terms with |"));
    variants.dataset.ft="aliases";
    const actionsLocal=el(compose,"div","buttons"),message=status(local.body);
    const merged=section(local.body,t("已合并","Merged"));
    const excluded=section(local.body,t("已停用","Stopped"));
    const restoreList=el(excluded.body,"div","out");
    let epoch=-1,revision=-1,poll,previous="",draftRevision;
    const inputWords=()=>variants.value.split(/[|,，、;；]/).map(s=>s.trim()).filter(Boolean);
    function action(p,text,key,run,primary=false){
      const b=button(p,text,run,message,primary);
      b.dataset.ft=key;return b;
    }
    function highlight(){
      // Keep a draft intact until the user explicitly saves or cancels it.
      for(const x of local.body.querySelectorAll('[data-ft="approve"],[data-ft="ignore"],[data-ft="resetIgnored"],[data-ft="hide"],[data-ft="restore"],[data-ft="edit"],[data-ft="split"]'))
        x.disabled=!compose.hidden||x.dataset.invalid==="true";
      const chosen=new Set(inputWords());
      for(const b of learned.querySelectorAll("button[data-term]"))
        b.setAttribute("aria-pressed",String(!compose.hidden&&chosen.has(b.dataset.term)));
    }
    function cancel(){
      compose.hidden=true;previous="";toolsLocal.hidden=false;
      canonical.value="";variants.value="";highlight();
    }
    function edit(group){
      draftRevision=revision;
      previous=group?.name||"";
      compose.hidden=false;toolsLocal.hidden=true;
      canonical.value=previous;
      variants.value=group?.aliases.join(" | ")||"";
      message("");highlight();canonical.focus();
    }
    function pickTerm(term){
      const fresh=compose.hidden;
      if(fresh)edit();
      const words=new Set(inputWords());
      if(words.has(term))words.delete(term);else words.add(term);
      variants.value=[...words].join(" | ");
      if(fresh||!canonical.value.trim()){
        canonical.value=term;
        canonical.focus();canonical.select();
      }
      highlight();
    }
    function apply(change,notice,report=message){
      try{
        app.editVocabulary({...change,revision:compose.hidden?revision:draftRevision});
        cancel();sync();message(notice);
      }catch(err){
        const errors={
          conflict:t("该词已停用或已归入另一组。请先恢复，或编辑原有合并。","A term is stopped or belongs to another group. Restore it or edit the existing group."),
          empty:t("请再选一个词，或填写不同的统一名称。","Choose another term or a different preferred name."),
          word:t("请用简短名称，每个词最多 64 个字符，不含类别前缀。","Enter short names without facet prefixes, up to 64 characters each."),
          stale:t("词表已更新，请重新选择。","The vocabulary changed. Please select again."),
          max:t("请减少词数，每组最多 32 个其他写法。","Use fewer terms, up to 32 other spellings per group.")
        };
        if(err.message==="stale"){cancel();sync();report=message;}
        report(errors[err.message]||t("未能保存词表修改。","Could not save vocabulary edits."),true);
      }
    }
    action(toolsLocal,t("＋ 合并同义词","＋ Merge synonyms"),"new",()=>edit());
    const saveMerge=action(actionsLocal,t("保存合并","Save merge"),"save",()=>{
      apply({action:"merge",name:canonical.value,aliases:inputWords(),previous},t("已合并，可用任一写法搜索。","Merged. Search using either spelling."));
    },true);
    action(actionsLocal,t("取消","Cancel"),"cancel",()=>{cancel();message("");});
    variants.oninput=highlight;
    compose.addEventListener("keydown",event=>{
      if(event.isComposing||![canonical,variants].includes(event.target))return;
      if(event.key==="Enter"){event.preventDefault();saveMerge.click();}
      if(event.key==="Escape"){event.preventDefault();event.stopPropagation();cancel();message("");}
    });
    function renderChoice(label,row,rec,names,key,token){
      const draft=drafts.get(key)||{keep:rec.name,custom:false,text:""};
      const options=el(label,"div","choices");
      options.setAttribute("role","group");
      options.setAttribute("aria-label",t("选择保留名称","Choose a name to keep"));
      const buttons=names.map(name=>{
        const b=action(options,name,"keep",()=>{draft.keep=name;draft.custom=false;update();});
        b.dataset.name=name;
        b.setAttribute("aria-label",t("保留 ","Keep ")+name);
        return b;
      });
      const custom=action(options,t("＋ 自定义","＋ Custom"),"custom",()=>{
        draft.custom=true;update();input.focus();
      });
      const input=field(label,t("输入要保留的名称","Enter a preferred name"),draft.text);
      input.dataset.ft="customName";
      const report=status(label);
      const confirm=action(row,t("确认合并","Merge"),"approve",()=>{
        if(!compose.hidden||!row.isConnected)return;
        const value=draft.custom?input.value.trim():draft.keep;
        if(!value)return;
        apply({action:"approve",id:rec.id,epoch:token,choice:{kind:draft.custom?"custom":"term",value}},
          t("已合并到「"+value+"」，可在「已合并」中修改。","Merged into "+value+". Edit under Merged."),report);
      });
      function update(){
        report("");
        drafts.set(key,draft);
        for(const b of buttons)b.setAttribute("aria-pressed",String(!draft.custom&&b.dataset.name===draft.keep));
        custom.setAttribute("aria-pressed",String(draft.custom));
        input.hidden=!draft.custom;
        const target=draft.custom?draft.text.trim():draft.keep;
        confirm.dataset.invalid=String(!target);
        confirm.disabled=!compose.hidden||!target;
        confirm.title=target?t("确认合并到 ","Merge into ")+target:t("请输入名称","Enter a name");
        confirm.setAttribute("aria-label",confirm.title);
      }
      input.oninput=()=>{draft.text=input.value;update();};
      input.onkeydown=event=>{
        if(event.isComposing)return;
        if(event.key==="Enter")event.preventDefault();
        if(event.key==="Escape"){
          event.preventDefault();event.stopPropagation();
          draft.custom=false;update();buttons.find(b=>b.dataset.name===draft.keep).focus();
        }
      };
      update();
      return input;
    }
    function renderReview(state){
      const {recommendations:list,ignoredCount,reviewEpoch:token}=state;
      if(lastReview===token)return;
      lastReview=token;
      reviewBox.details.hidden=!adapt.checked;
      reviewBox.badge.textContent=t(list.length+" 组",list.length+"");
      if(!openedReview&&list.length){reviewBox.details.open=true;openedReview=true;}
      // A background refresh or a decision on a different row must not
      // change an unconfirmed preference for the same set of spellings.
      const focus=d.activeElement;
      const refocus=focus?.dataset?.ft==="customName"?[focus.selectionStart,focus.selectionEnd]:null;
      const keys=new Map(list.map(r=>[r,JSON.stringify([r.id,FTPersonal.choices(state.edits,r)])]));
      const active=new Set(keys.values());
      for(const key of drafts.keys())if(!active.has(key))drafts.delete(key);
      reviewHint.hidden=!list.length;
      recommendList.replaceChildren();
      const change=(action,id,notice)=>{
        if(!compose.hidden)return;
        apply({action,id,epoch:token},notice);
      };
      if(!list.length){
        note(recommendList,t("暂时没有新的合并建议。","No new suggestions."));
      }
      function showBatch(start){
        for(const rec of list.slice(start,reviewLimit)){
          const row=el(recommendList,"div","alias-row");
          row.classList.add("ft-pref-recommend");
          const label=el(row,"div","alias-label");
          const key=keys.get(rec);
          const input=renderChoice(label,row,rec,FTPersonal.choices(state.edits,rec),key,token);
          if(refocus&&focus.ftChoiceKey===key&&!input.hidden){
            input.focus({preventScroll:true});input.setSelectionRange(...refocus);
          }
          input.ftChoiceKey=key;
          const why={
            glossary:rec.extra?t("离线词典 · 补充别名","Offline glossary · New alias"):t("离线词典 · 已有多种写法","Offline glossary · Multiple forms"),
            verified:t("词典和文献括注","Glossary and definitions"),
            spelling:t("拼写或词形变体","Spelling variants"),
            abbr:t("缩写与全称","Abbreviation and expansion"),
            triple:t("中英文全称与缩写","Bilingual definition and abbreviation"),
            paired:t("中英文括注","Bilingual definition")
          };
          const evidence=rec.reason==="verified"?t(" · 至少 "+rec.n+" 篇"," · At least "+rec.n+(rec.n===1?" paper":" papers")):
            rec.n?t(" · "+rec.n+" 篇"," · "+rec.n+(rec.n===1?" paper":" papers")):"";
          el(label,"span","reason",why[rec.reason]+evidence);
          const skip=action(row,t("忽略","Ignore"),"ignore",()=>change("ignore",rec.id,t("已忽略此建议。","Suggestion ignored.")));
          skip.setAttribute("aria-label",t("忽略合并建议 ","Ignore suggestion for ")+rec.name);
        }
        if(reviewLimit<list.length){
          const more=action(recommendList,t("查看更多","Show more"),"more",()=>{
            more.remove();const offset=reviewLimit;reviewLimit+=3;showBatch(offset);highlight();
          });
        }
      }
      showBatch(0);
      if(ignoredCount)action(recommendList,t("恢复已忽略的建议","Restore ignored suggestions")+" ("+ignoredCount+")",
        "resetIgnored",()=>change("resetIgnored",null,t("已恢复，正在重新检查。","Restored. Checking again.")));
      highlight();
    }
    function renderEdits(data){
      merged.details.hidden=!data.groups.length;
      excluded.details.hidden=!data.hidden.length;
      merged.badge.textContent=String(data.groups.length);
      excluded.badge.textContent=String(data.hidden.length);
      merged.body.replaceChildren();restoreList.replaceChildren();
      for(const group of data.groups){
        const row=el(merged.body,"div","alias-row");
        const label=el(row,"div","alias-label");
        el(label,"strong","",group.name);
        el(label,"span","",group.aliases.join(" · "));
        action(row,t("编辑","Edit"),"edit",()=>edit(group));
        action(row,t("取消合并","Unmerge"),"split",()=>{
          apply({action:"split",previous:group.name},t("已取消合并，符合条件的词会重新出现。","Unmerged. Eligible terms will return."));
        });
      }
      for(const word of data.hidden){
        const b=action(restoreList,word+" · "+t("恢复","Restore"),"restore",()=>{
          apply({action:"restore",word},t("已恢复学习，达到门槛后会再次出现。","Learning restored. The term can return when eligible."));
        });
        b.dataset.word=word;
      }
    }
    function sync(){
      w.clearTimeout(poll);
      if(!app||w.closed)return;
      const state=app.learningStatus();
      const {size=0,pending,partial,terms,epoch:current,revision:rev,edits}=state;
      if(local.details.open)renderReview(state);
      local.badge.textContent=!adapt.checked?t("已关闭","Off"):
        (pending?t("学习中 · ","Learning · "):partial?t("部分完成 · ","Partial · "):"")+
        t(size+" 篇 · "+terms.length+" 个词",size+(size===1?" paper · ":" papers · ")+terms.length+(terms.length===1?" term":" terms"))+
        (state.recommendations.length?" · "+t(state.recommendations.length+" 组建议",state.recommendations.length+" suggested"):"");
      if(local.details.open&&rev!==revision){
        revision=rev;renderEdits(edits);
      }
      if(local.details.open&&current!==epoch){
        const offset=learned.scrollTop;
        epoch=current;learned.replaceChildren();
        let shown=0;
        function more(){
          const end=Math.min(terms.length,shown+64);
          for(;shown<end;shown++){
            const {word,n,role}=terms[shown];
            const pair=el(learned,"span","pair");
            const pick=action(pair,word+" · "+n,"pick",()=>pickTerm(word));
            pick.dataset.term=word;
            pick.title=t("选择或合并 ","Select or merge ")+word+" · "+FTFacets.title(role||"keyword",t);
            const drop=action(pair,"×","hide",()=>{
              apply({action:"hide",word},t("已停用「"+word+"」，可在「已停用」中恢复。","Stopped “"+word+"”. Restore it under Stopped."));
            });
            drop.dataset.word=word;
            drop.title=t("全库停用 ","Stop suggesting across My Library · ")+word;
            drop.setAttribute("aria-label",drop.title);
          }
          if(shown<terms.length){
            const next=action(learned,t("显示更多","Show more")+" ("+(terms.length-shown)+")","",()=>{
              next.remove();more();highlight();
            });
          }
        }
        more();
        learned.scrollTop=offset;highlight();
      }
      if(pending&&root.isConnected)poll=w.setTimeout(sync,1200);
    }
    adapt.onchange=()=>{app.setOption("adaptive",adapt.checked);sync();};
    local.details.ontoggle=sync;
    const unwatch=app.watchReview(()=>{
      if(!root.isConnected||w.closed){unwatch();return;}
      w.clearTimeout(poll);poll=w.setTimeout(sync,0);
    });
    w.addEventListener("unload",()=>{w.clearTimeout(poll);unwatch();},{once:true});
    sync();
    const vocab=section(root,t("标签词表","Vocabulary"));
    const v=vocab.body;
    const bar=el(v,"div","buttons");
    const preset=select(bar,t("预设词表","Preset"),[
      ["general","中文通用"],["english","General EN"],["battery",t("电池材料","Batteries · 中文")],
      ["health",t("临床与公卫","Health · 中文")],["social",t("社科","Social sciences · 中文")]]);
    const text=el(v,"textarea");text.rows=9;text.spellcheck=false;text.value=app.getVocab();
    text.setAttribute("aria-label",t("词表规则","Tag rules"));
    const actions=el(v,"div","buttons"),say=status(v);
    function updateCount(){
      const count=FT.compile(app.getVocab()).length;
      vocab.badge.textContent=t(count+" 条规则",count+" rules");
    }
    updateCount();
    const dirty=()=>say(t("词表有未保存的修改","Unsaved vocabulary changes"));
    text.oninput=dirty;
    function append(lines){
      text.value=FTVocab.combine(text.value,lines);text.scrollTop=text.scrollHeight;dirty();
    }
    button(bar,t("加入词表","Merge preset"),()=>append(FT_PACKS[preset.value]),say);
    button(bar,t("导入","Import"),async()=>{const s=await app.template(w);if(s)append(s);},say);
    button(bar,t("导出","Export"),async()=>{
      FT.compile(text.value);
      if(await app.template(w,text.value))say(t("词表已导出","Vocabulary exported"));
    },say);
    button(actions,t("保存词表","Save rules"),()=>{
      app.saveRules(text.value,app.pref("auto",false),app.pref("filing",false),app.pref("topics",true),app.pref("preview",true));
      updateCount();sync();say(t("词表已保存","Vocabulary saved"));
    },say,true);
    button(actions,t("撤销未保存修改","Revert draft"),()=>{text.value=app.getVocab();say("");},say);
    const tools=section(v,t("提取短语与合并同义词","Discover terms and merge aliases")).body;
    const discover=el(tools,"div","buttons");
    const range=select(discover,t("范围","Scope"),[["selected",t("当前选择","Selection")],["all",t("个人文库","My Library")]]);
    const groupName=field(discover,t("标签类别","Facet"),t("主题","Subject"));groupName.className="ft-pref-terms";
    const choices=el(tools,"div","out");
    const selected=()=>Zotero.getMainWindow()?.ZoteroPane?.getSelectedItems()?.filter(app.eligible)||[];
    if(selected().length<2)range.value="all";
    async function metas(){
      const items=range.value==="all"?await app.all():selected();
      return items.map(x=>({title:x.getField("title",false,true)||"",tags:x.getTags().map(a=>a.tag)}));
    }
    async function words(){
      const result=FTVocab.suggest(await metas(),FT.compile(text.value));
      choices.replaceChildren();
      if(!result.length)say(t("这个范围没有重复短语","No repeated phrases in this scope"));
      return result;
    }
    const rule=m=>groupName.value.trim()+"/"+m.word+" = ";
    button(discover,t("发现短语","Find phrases"),async()=>{
      for(const m of await words())button(choices,m.word+" · "+m.count,()=>append(rule(m)),say);
    },say);
    button(discover,t("生成草稿","Draft rules"),async()=>{
      const found=(await words()).slice(0,12);if(found.length)append(found.map(rule).join("\n"));
    },say);
    const aliases=el(tools,"div","buttons");
    const target=field(aliases,t("标准标签，如 表征/XRD","Tag, e.g. Technique/XRD"));
    const forms=field(aliases,t("别名 1 | 别名 2","Alias 1 | Alias 2"));
    button(aliases,t("合并","Merge"),()=>{
      if(!FT.safeTag(target.value.trim())||!forms.value.trim())throw Error("alias");
      append(target.value.trim()+" = "+forms.value.trim());
    },say);
    button(aliases,t("检查已有标签","Audit existing tags"),async()=>{
      const map=FTVocab.aliases(FT.compile(text.value)),counts=new Map();
      for(const m of await metas())for(const a of FTVocab.changes(m.tags,map)){
        const label=a.from+" → "+a.to;counts.set(label,(counts.get(label)||0)+1);
      }
      choices.replaceChildren();
      for(const [name,n] of counts)el(choices,"span","",name+" · "+n);
      if(!counts.size)say(t("未发现同义标签","No aliases found"));
    },say);
    const syntax=section(v,t("规则写法","Rule format")).body;
    note(syntax,t("分类/名称 匹配主目录，问题/名称 匹配子目录，其余前缀用于特征。方法/LLM = 大语言模型 | large language model",
      "Category/Name matches a primary collection. Topic/Name matches a subcollection. Other prefixes define features. Method/LLM = large language model"));
    note(syntax,t("用 | 分隔别名，& 两侧留空格表示同时命中。~ 关闭名称匹配，+ 只匹配题名，! 排除该词。保存词表不会修改已保存的标签。",
      "Separate alternatives with | and join required terms with spaced &. Use ~ to disable the label, + for titles, ! for exclusions. Saving leaves existing tags intact."));
    const service=section(root,t("模型服务","Model service"),model()?.name||t("已关闭","Off"));
    const m=service.body,grid=el(m,"div","fields");
    el(grid,"span","",t("服务","Provider"));
    const mode=select(grid,t("模型服务","Provider"),[["off",t("关闭","Off")],["local",t("本机 · Ollama 或兼容服务","Local · Ollama or compatible")],["cloud",t("在线 · OpenAI 或兼容服务","Online · OpenAI or compatible")]]);
    mode.value=model()?.mode||"off";
    const urlLabel=el(grid,"span","","Base URL"),address=field(grid,"Base URL",model()?.base||"");
    const idLabel=el(grid,"span","",t("模型名称","Model ID")),name=field(grid,t("模型 ID","Model ID"),model()?.name||"");
    const ask=toggle(m,t("每次请求时输入 API Key","Prompt for an API key per batch"),model()?.askKey||false);
    function showService(){
      for(const n of [address,name,urlLabel,idLabel,ask.parentNode])n.hidden=mode.value==="off";
    }
    showService();
    mode.onchange=()=>{
      const current=model();
      const same=mode.value===current?.mode;
      address.value=same?current.base:endpoints[mode.value]||"";
      name.value=same?current.name:"";ask.checked=same?current.askKey:mode.value==="cloud";showService();
    };
    const saved=status(m);
    button(m,t("保存模型设置","Save model settings"),()=>{
      try{saveModel(mode.value,address.value,name.value,ask.checked);}
      catch{saved(t("请输入模型名称。本机限回环地址，在线服务须使用 HTTPS。","Enter a model ID and a loopback URL for local or an HTTPS URL for online use."),true);return;}
      service.badge.textContent=model()?.name||t("已关闭","Off");
      saved(t("设置已保存","Settings saved"));
    },saved,true);
    note(m,t("只在标签页手动请求并确认后发送题名、最多 4,000 字符摘要和词表标签名。不会发送 PDF、笔记或保存密钥。在线服务可能收费。",
      "Only confirmed manual requests send titles, up to 4,000 abstract characters and vocabulary labels. PDFs and notes stay local. Keys are never saved. Online services may charge."));
    const help=section(root,t("使用说明","How it works")).body;
    note(help,t("分类只在个人文库的 FacetTags 下追加目录关系，原目录和标签保持不变。手动写入标签是独立操作，批量确认会处理所有结果页的勾选项。",
      "Filing adds memberships under FacetTags in My Library, leaving existing collections and tags intact. Tagging is separate. Batch actions cover checked results across all pages."));
    note(help,t("◇ 是离线建议，◆ 是本机自动写入的标签。单击标签筛选，再点其他标签取交集。右侧双击编辑，＋ 新增，悬停点 × 让本篇不再建议该词。排除记录仅保存在本机。",
      "◇ marks a suggestion, ◆ an automatically saved tag. Click tags to intersect results. In Info, double-click to edit, use ＋ to add and × to dismiss locally for that paper."));
    note(help,t("自动写入和自动归档只处理新增或更新文献的题名匹配，不会自动读取 PDF 或调用模型。自动归档不包含在标签撤销范围内。",
      "Automatic writes and filing use title matches on new or updated items. PDFs and models run manually. Undoing a tag batch does not undo filing."));
  }
  async function start(id,hooks){
    app=hooks;
    Zotero.FacetTagsPreferences=mount;
    try{await Zotero.PreferencePanes.register({pluginID:id,id:paneID,label:"FacetTags",image:"icon.svg",
      src:"preferences.xhtml",scripts:["preferences.js"],stylesheets:["preferences.css"]});}
    catch(err){stop();throw err;}
  }
  function stop(){
    if(Zotero.FacetTagsPreferences===mount)delete Zotero.FacetTagsPreferences;
    app=null;
    // Zotero unregisters the pane on plugin shutdown.
  }
  return {start,stop,model,open:()=>Zotero.Utilities.Internal.openPreferences(paneID)};
})();
