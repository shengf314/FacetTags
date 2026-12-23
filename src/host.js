// SPDX-License-Identifier: MPL-2.0
const FTApp = (() => {
  const prefix="facettags.";
  const zh = String(Zotero.locale || "en").startsWith("zh");
  const t=(cn,en)=>zh?cn:en;
  const pref = (k,fallback="")=>Zotero.Prefs.get(prefix+k) ?? fallback;
  // New profiles and upgrades use the same defaults. Never overwrite a stored false.
  const optionDefaults={adaptive:true,preview:true,fastSelection:true,topics:true,auto:false,filing:false};
  const option=name=>!!pref(name,optionDefaults[name]);
  const set = (k,v)=>Zotero.Prefs.set(prefix+k,v);
  const originalBattery=FTVocab.combine(FT_PREVIOUS.general,FT_BATTERY_021);
  const upgrades=new Map();
  for(const k of ["general","english"]){
    upgrades.set(FT_PREVIOUS[k],FT_PACKS[k]);
    const full=FTVocab.combine(FT_PACKS[k],FT_PACKS.battery);
    for(const old of [FT_BATTERY_021,FT_PREVIOUS.battery])
      upgrades.set(FTVocab.combine(FT_PREVIOUS[k],old),full);
  }
  const getVocab=()=>{
    const text=pref("rules",zh?FT_PACKS.general:FT_PACKS.english);
    if(pref("customPreset",false)&&text===originalBattery)return text;
    return upgrades.get(text)||text;
  };
  let rules, activeTags, aliasMap, lookup, running=false, observer, last=[], version=0;
  const rootName="FacetTags";
  const previewCache=new WeakMap();
  const editing=new WeakMap();
  function tagSet(name,key){
    try{
      const data=JSON.parse(pref(name+"."+key,"[]"));
      if(Array.isArray(data))return new Set(data.filter(x=>typeof x==="string"));
    }catch{}
    return new Set();
  }
  const saveSet=(name,key,tags)=>set(name+"."+key,JSON.stringify([...tags]));
  const norm=tag=>FT.canon(FT.mappedTag(tag));
  // A short title clue may later acquire a vocabulary prefix. A qualified
  // dismissal, however, must not hide a different facet with the same name.
  const allowAll=()=>false;
  allowAll.local=allowAll;
  function blockedFor(key){
    const history=[...tagSet("dismissed",key),...tagSet("assigned",key)];
    if(!history.length)return allowAll;
    const full=new Set(),short=new Set(),local=new Set();
    for(const name of history){
      local.add(FTAdaptive.identity(name));
      full.add(norm(name));
      if(FT.safeTag(name))short.add(norm(FT.mappedTag(name).split("/")[1]));
    }
    const blocked=tag=>full.has(norm(tag))||(FT.safeTag(tag)?
      full.has(norm(FT.mappedTag(tag).split("/")[1])):short.has(norm(tag)));
    blocked.local=tag=>personal.protectedNames(tag).some(s=>local.has(FTAdaptive.identity(s)));
    return blocked;
  }
  function forgetAutomatic(x,tag){
    const owned=tagSet("autoWritten",x.key);
    if(owned.delete(tag)){
      saveSet("autoWritten",x.key,owned);
      previewCache.delete(x);
    }
  }
  let learner=null,learned=[],learnedEpoch=0,matchLocal=()=>[],reserved=new Set();
  let edits=FTPersonal.empty(),personal,editsKey,revision=0;
  let recommendations=[],ignored=new Set(),reviewEpoch=0;
  const reviewers=new Set();
  function review(list){
    recommendations=list.filter(x=>!ignored.has(x.id));
    reviewEpoch++;
  }
  function watchReview(fn){
    reviewers.add(fn);return ()=>reviewers.delete(fn);
  }
  const resolveTag=tag=>personal.resolve(tag);
  const display=FTDisplay.create({read:pref,write:set,normalize:tag=>norm(resolveTag(tag)),
    changed(){
      if(!running)return;
      FTInline.layout();
      FTCompat.refresh();
    }});
  function configurePersonal(){
    personal=FTPersonal.compile(edits,activeTags,option("adaptive"));
    reserved=FTAdaptive.reserved(rules);
    for(const key of personal.excluded)reserved.add(key);
  }
  function remember(set,tag){
    set.add(tag);
    for(const word of personal.protectedNames(tag))set.add(word);
  }
  function updateIndex(){
    activeTags=new Set(rules.filter(r=>!r.category).map(r=>r.tag));
    aliasMap=FTVocab.aliases(rules);
    lookup=FTVocab.buildLookup(rules);
    configurePersonal();
  }
  const menus=[],columns=[],pending=new Map(), panels=new Set();
  const eligible=x=>!!x && !x.deleted && x.libraryID===Zotero.Libraries.userLibraryID &&
    x.isRegularItem() && x.isEditable() && !x.isFeedItem;
  function meta(x){
    const native=x.getTags();
    return {title:String(x.getField("title",false,true)||""), abstract:String(x.getField("abstractNote")||""),
      tags:native.map(a=>a.tag),types:native.map(a=>a.type===1?"1":"0").join("")};
  }
  // The model is local to this library. Only bounded, validated, literal
  // suggestions survive restart. Never append learned words to executable rules.
  function cacheKey(){
    return "adaptiveV1."+ (Zotero.Users?.getCurrentUserID?.()||Zotero.Users?.getLocalUserKey?.()||"local")
      +"."+Zotero.Libraries.userLibraryID;
  }
  function editVocabulary(edit){
    if(!running||edit.revision!==revision||editsKey!==personalKey())throw Error("stale");
    if(["approve","ignore","resetIgnored"].includes(edit.action)){
      const rec=recommendations.find(x=>x.id===edit.id);
      if(!option("adaptive")||edit.epoch!==reviewEpoch||(!rec&&edit.action!=="resetIgnored"))throw Error("stale");
      if(edit.action!=="approve"){
        const next=rec?new Set([...ignored,rec.id]):new Set();
        if(JSON.stringify([...next]).length>48000)throw Error("max");
        saveSet("synonymIgnoresV1",editsKey,next);
        ignored=next;
        review(recommendations);
        learner?.enqueue([]);
        return;
      }
      edit=FTPersonal.approval(edits,rec,edit.choice);
    }
    const next=FTPersonal.change(edits,edit);
    set(editsKey,JSON.stringify(next));
    edits=next;
    const touched=new Set([edit.name,edit.word,edit.previous,...(edit.aliases||[])].filter(Boolean).map(FTAdaptive.identity));
    review(recommendations.filter(r=>![r.name,...r.aliases].some(t=>touched.has(FTAdaptive.identity(t)))));
    revision++;version++;
    configurePersonal();
    publish(learned,false,true);
    // Re-rank in-memory votes. No new scan, metadata changes or writes.
    learner?.enqueue([]);
    FTInline.changed();
    FTCompat.refresh();
    settingsChanged("adaptive");
  }
  function personalKey(){return cacheKey().replace("adaptiveV1.","adaptiveEditsV1.");}
  function publish(words,refresh=false,force=false){
    const next=FTAdaptive.validate(words).filter(o=>!FTAdaptive.covered(o,reserved));
    if(!force&&JSON.stringify(next)===JSON.stringify(learned))return;
    const changed=next.length!==learned.length||next.some((o,i)=>
      o.word!==learned[i].word||o.exact!==learned[i].exact||o.role!==learned[i].role);
    learned=next;
    learnedRoles=new Map(next.filter(x=>x.role).map(x=>[x.key,x.role]));
    matchLocal=FTAdaptive.matcher([...next,...personal.terms],resolveTag);
    learnedEpoch++;
    if(refresh){
      // Counts affect tooltips only. Do not invalidate the entire item tree for them.
      if(changed){
        FTInline.changed();
        FTCompat.refresh();
      }else FTInline.queue();
    }
  }
  function learn(){
    review([]);
    learner?.stop();learner=null;
    if(!option("adaptive")||!Zotero.Items?.getAll||!Zotero.getMainWindow){
      publish([]);return;
    }
    const key=cacheKey();
    try{publish(JSON.parse(pref(key,"[]")));}catch{publish([]);}
    const metadata=x=>eligible(x)?meta(x):null;
    learner=FTLearning.create({
      window:()=>Zotero.getMainWindow(),
      blocked:w=>panels.size>0||!FTCompat.inLibrary(w)||
        !!w.document?.querySelector(".ftag-edit"),
      ids:()=>Zotero.Items.getAll(Zotero.Libraries.userLibraryID,true,false,true),
      read:id=>{
        let x;
        try{x=Zotero.Items.get(id);}catch{}
        return x?metadata(x):Zotero.Items.getAsync(id).then(metadata);
      },
      exclude:()=>reserved,
      relations:FTSynonyms.createIndex(),context:()=>({rules,edits,zh,ignored}),
      report:e=>Zotero.logError(e),
      commit:(list,suggestions=[])=>{
        if(!running||!option("adaptive")||cacheKey()!==key)return;
        publish(list,true);
        review(suggestions);
        for(const notify of reviewers)try{notify();}catch(e){Zotero.logError(e);}
        const json=JSON.stringify(learned);
        if(json!==pref(key,"[]"))set(key,json);
      }
    });
  }
  function learningStatus(){
    return {...learner?.status(),terms:learned,epoch:learnedEpoch,revision,edits,
      recommendations,reviewEpoch,ignoredCount:ignored.size};
  }
  function addLocal(hits,m,blocked){
    if(!learned.length&&!personal.terms.length)return;
    for(const h of matchLocal(m,blocked.local))
      if(!hits.some(row=>row.tag===h.tag))hits.push(h);
  }
  let learnedRoles=new Map();
  function enrich(hits,m,blocked,cached){
    cached.parts??=FTFacets.collect(m,FTAdaptive.valid);
    FTFacets.supplement(m,hits,cached.parts,p=>FTAdaptive.covered(p,reserved)||blocked.local(p.word));
  }
  function classify(m,hits){
    return FTFacets.suggest(FTVocab.classify(m,rules),hits);
  }
  function preview(x){
    if(!eligible(x))return null;
    // Item-tag notifications can arrive while saveTx is still running.
    // Keep the last committed chips until the correction history is ready.
    if(editing.has(x))return editing.get(x);
    const m=meta(x);
    let cached=previewCache.get(x);
    const prev=cached?.meta;
    if(!prev||cached.version!==version||prev.title!==m.title||prev.abstract!==m.abstract||
       prev.types!==m.types||prev.tags.some((tag,i)=>tag!==m.tags[i])){
      const show=option("preview"),blocked=blockedFor(x.key);
      const hits=show?FT.propose(m,rules):[];
      cached={version,meta:m,show,blocked,base:personal.project(hits,m,blocked),allowClue:show&&!m.tags.length&&!hits.length};
      previewCache.set(x,cached);
    }
    // Reuse compiled-rule results across vocabulary updates. Rematch only
    // when a row is displayed or queried, never walk the whole library here.
    if(cached.epoch!==learnedEpoch){
      const {blocked,base,show}=cached;
      const hits=base.slice();
      if(show)addLocal(hits,m,blocked);
      if(show&&option("adaptive"))enrich(hits,m,blocked,cached);
      if(cached.allowClue&&!hits.length){
        const word=FTEditor.clue(m.title,m.abstract);
        if(word&&!personal.excluded.has(FTAdaptive.identity(word))&&!blocked.local(word))hits.push({tag:word,word,field:"title",picked:true,clue:true});
      }
      const labels=FTInline.labels(m.tags,hits,activeTags,learnedRoles,m.types);
      if(m.tags.length){
        const owned=tagSet("autoWritten",x.key);
        for(const r of labels)if(r.source==="saved"){
          if(owned.has(r.tag)&&!r.nativeAutomatic)r.automatic=true;
        }
      }
      Object.assign(cached,{hits,original:labels,epoch:learnedEpoch,layout:-1,category:null});
    }
    if(cached.layout!==display.epoch){
      cached.labels=display.arrange(x,cached.original);
      cached.layout=display.epoch;
    }
    return cached;
  }
  function problem(cn,en){
    const userMessage=t(cn,en);
    throw Object.assign(new Error(userMessage),{userMessage});
  }
  function refreshItem(x){
    editing.delete(x);
    previewCache.delete(x);
    if(running){FTInline.refresh();FTCompat.refresh();}
  }
  function dismiss(item,tag){
    const id=item?.id,key=item?.key;
    if(!running||!eligible(item))return Promise.resolve(false);
    return queue(async()=>{
      const x=await Zotero.Items.getAsync(id);
      if(!running||!eligible(x)||x.key!==key||editing.has(x))return false;
      const start=preview(x);
      const label=start.labels.find(r=>r.tag===tag);
      if(!label||label.source==="saved"&&!label.automatic)return false;
      const hidden=tagSet("dismissed",key);
      remember(hidden,tag);
      // A preview only changes a local preference. Only a proven automatic
      // write by this version may remove a native item-tag association.
      if(label.automatic){
        if(!tagSet("autoWritten",key).has(tag)||!x.hasTag(tag)||x.getTagType(tag)===1)return false;
        const before=x.getTags().map(t=>({...t}));
        editing.set(x,start);
        try{
          if(!x.removeTag(tag))return false;
          try{await x.saveTx();}catch(err){x.setTags(before);throw err;}
          saveSet("dismissed",key,hidden);
          forgetAutomatic(x,tag);
        }finally{refreshItem(x);}
      }else{
        saveSet("dismissed",key,hidden);
        refreshItem(x);
      }
      return true;
    });
  }
  function beginEdit(item,tag){
    const start=preview(item);
    const old=start?.labels.find(r=>r.tag===tag);
    if(!start||tag&&!old)return;
    const token={id:item.id,key:item.key,version,meta:start.meta};
    return {label:old?.label||"",save:raw=>queue(async()=>{
      const x=await Zotero.Items.getAsync(token.id);
      if(!running||!canSave(x,token)||old&&!preview(x).labels.some(r=>r.tag===tag&&r.source===old.source))
        problem("这篇文献已更改，请重新编辑。","The paper has changed. Edit it again.");
      const name=FTEditor.resolve(raw,old,activeTags);
      if(!name||/[\x00-\x1f\x7f]/.test(name)||Array.from(name).length>(Zotero.Tags?.MAX_SYNC_LENGTH||255))
        problem("请输入不超过 255 个字符的单个标签。","Enter a single tag of at most 255 characters.");
      const replace=old?.source==="saved";
      if(replace&&name===tag){
        if(old.automatic){forgetAutomatic(x,tag);refreshItem(x);}
        return;
      }
      const same=s=>FT.canon(FT.mappedTag(s))===FT.canon(FT.mappedTag(name));
      if(token.meta.tags.some(s=>s!==tag&&same(s)))
        problem("这篇文献已经有这个标签。","This paper already has that tag.");
      const before=x.getTags().map(o=>({...o}));
      const history=new Set(JSON.parse(pref("assigned."+x.key,"[]")));
      // Store corrections per item, not as a rename of the library-wide tag.
      if(old){remember(history,tag);history.add(FT.mappedTag(tag));}
      history.add(name);
      editing.set(x,start);
      try{
        const changed=replace?x.replaceTag(tag,name):x.addTag(name,0);
        if(!changed)problem("标签已更改，请重新编辑。","The tag changed. Edit it again.");
        try{await x.saveTx();}
        catch(e){x.setTags(before);throw e;}
        set("assigned."+x.key,JSON.stringify([...history]));
        if(replace)forgetAutomatic(x,tag);
        forgetAutomatic(x,name);
        if(old)display.rename(x,tag,name);
      }finally{
        refreshItem(x);
      }
    })};
  }
  function snapshot(x){
    const m=meta(x);
    const blocked=blockedFor(x.key);
    const hits=personal.project(FT.propose(m,rules),m,blocked);
    addLocal(hits,m,blocked);
    const citation=[x.firstCreator,x.getField("date",false,true),x.getField("DOI"),x.getField("publicationTitle",false,true)].filter(Boolean).join(" · ");
    const classification=classify(m,hits);
    const aliases=FTVocab.changes(m.tags,aliasMap).filter(a=>!blocked(a.to)&&!personal.denied(a.to)&&!personal.group(a.to));
    for(const {to,from} of aliases)if(!m.tags.includes(to)&&!hits.some(h=>h.tag===to))
      hits.push({tag:to,topic:FT.isTopic(to),picked:false,field:t("同义词","Alias"),word:from});
    const year=String(x.getField("date",false,true)||"").match(/\b(?:1[5-9]|20|21)\d{2}\b/)?.[0]||"";
    const byline=[x.firstCreator,year,x.getField("publicationTitle",false,true)].filter(Boolean).join(" · ");
    return {id:x.id,key:x.key,meta:m,hits,version,citation,byline,classification,aliases};
  }
  function settingsChanged(name){
    for(const close of panels)close.settingsChanged?.(name);
  }
  function setOption(name,value){
    if(!Object.hasOwn(optionDefaults,name))throw Error("option");
    set(name,!!value);
    if(name==="adaptive"){configurePersonal();learn();publish(learned,false,true);}
    if(name==="adaptive"||name==="preview"){
      version++;
      FTCompat.refresh();
      FTInline.refresh();
    }
    settingsChanged(name);
  }
  function saveRules(text,auto,file=false,topics=true,preview=true){
    const next=FT.compile(text);
    set("rules",text);set("auto",!!auto);set("filing",!!file);set("topics",!!topics);set("preview",!!preview);
    set("customPreset",true);
    version++;rules=next;updateIndex();review([]);
    publish(learned,false,true);learner?.enqueue([]);
    cancelPending();
    FTCompat.refresh();
    FTInline.refresh();
    settingsChanged("rules");
  }
  function child(parent,name){
    const candidates=(parent?Zotero.Collections.getByParent(parent.id):Zotero.Collections.getByLibrary(Zotero.Libraries.userLibraryID))
      .filter(x=>!x.deleted&&x.name===name);
    if(candidates.length>1)throw Error("Duplicate collection "+name);
    return candidates[0];
  }
  async function folder(parent,name){
    const found=child(parent,name);
    if(found)return found;
    const x=new Zotero.Collection();
    x.libraryID=Zotero.Libraries.userLibraryID;
    x.name=name;
    if(parent)x.parentID=parent.id;
    await x.saveTx();
    return x;
  }
  function fileRows(rows,topics,automatic=false){
    const allowed=new Set(rules.filter(r=>r.category).map(r=>r.tag.split("/")[1]));
    return queue(async()=>{
      let written=0,skipped=0,failed=0,links=0;
      for(const row of rows){
        if(!running||automatic&&!pref("filing",false))break;
        const blocked=blockedFor(row.key);
        const paths=FTVocab.plan({...row,hits:row.hits.filter(h=>!blocked(h.tag)&&(!automatic||!h.learned))},topics,automatic);
        if(!paths.length)continue;
        if(!allowed.has(paths[0][0])&&(automatic||row.classification.suggested!==paths[0][0]||
          !learned.some(o=>o.word===paths[0][0])))continue;
        try{
          const x=await Zotero.Items.getAsync(row.id);
          if(!canSave(x,row)){skipped++;continue;}
          const root=await folder(null,rootName);
          const main=await folder(root,paths[0][0]);
          const targets=[main];
          for(const [,name] of paths.slice(1))targets.push(await folder(main,name));
          if(!canSave(x,row)){skipped++;continue;}
          const seen=new Set(JSON.parse(pref("filed."+x.key,"[]")));
          const add=targets.filter(c=>!x.inCollection(c.id)&&(!automatic||!seen.has(c.key)));
          if(!add.length){skipped++;continue;}
          for(const c of add)x.addToCollection(c.id);
          try{await x.saveTx();}catch(e){
            for(const c of add)if(x.inCollection(c.id))x.removeFromCollection(c.id);
            throw e;
          }
          for(const c of add)seen.add(c.key);
          set("filed."+x.key,JSON.stringify([...seen]));written++;links+=add.length;
        }catch(e){Zotero.logError(e);failed++;}
      }
      return {written,skipped,failed,links};
    });
  }
  async function template(w,raw){
    const {FilePicker}=ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
    const fp=new FilePicker(),save=raw!==undefined;
    fp.init(w,t("FacetTags 词表","FacetTags vocabulary"),save?fp.modeSave:fp.modeOpen);
    fp.appendFilter("FacetTags JSON","*.json");
    if(save){fp.defaultString="FacetTags.json";fp.defaultExtension="json";}
    const rc=await fp.show();
    if(rc!==fp.returnOK&&rc!==fp.returnReplace)return;
    if(!/\.json$/i.test(fp.file))throw Error(".json");
    if(save){await IOUtils.writeUTF8(fp.file,FTVocab.pack(raw));return true;}
    if((await IOUtils.stat(fp.file)).size>420000)throw Error("420 kB");
    return FTVocab.unpack(await IOUtils.readUTF8(fp.file));
  }
  const canSave=(x,row)=>eligible(x)&&x.key===row.key&&row.version===version&&
    JSON.stringify(row.meta)===JSON.stringify(meta(x));
  let work=Promise.resolve();
  function queue(fn){
    const run=work.then(fn);
    work=run.catch(e=>Zotero.logError(e));
    return run;
  }
  function write(rows,automatic=false){
    return queue(async()=>{
      let count=0,skipped=0,failed=0;
      const done=[];
      for(const row of rows){
        if(!running || (automatic&&!pref("auto",false)))break;
        const want=row.hits.filter(h=>h.picked && (h.learned?
          !automatic&&(h.merged?personal.group(h.tag)?.tag===h.tag:learned.some(o=>o.word===h.tag)):(!automatic||h.field==="title")&&rules.some(r=>r.tag===h.tag)));
        if(!want.length)continue;
        try{
          const x=await Zotero.Items.getAsync(row.id);
          if(!canSave(x,row)){skipped++;continue;}
          // Preserve explicit user removals of previously assigned tags.
          const prior=new Set(JSON.parse(pref("assigned."+x.key,"[]")));
          const blocked=blockedFor(x.key);
          const add=want.map(h=>h.tag).filter(tag=>!blocked(tag)&&!x.hasTag(tag)&&(!automatic||!prior.has(tag)));
          if(!add.length)continue;
          for(const tag of add)x.addTag(tag,0);
          try {await x.saveTx();}
          catch(err){for(const tag of add)x.removeTag(tag);throw err;}
          done.push({key:x.key,id:x.id,add,after:JSON.stringify(meta(x))});
          count+=add.length;
          set("assigned."+x.key,JSON.stringify([...new Set([...prior,...add])]));
          if(automatic){
            saveSet("autoWritten",x.key,new Set([...tagSet("autoWritten",x.key),...add]));
            previewCache.delete(x);
            FTInline.changed();
          }
        }catch(err){Zotero.logError(err);failed++;}
      }
      if(!automatic&&done.length)last=done;
      return {count,skipped,failed};
    });
  }
  function undo(){
    return queue(async()=>{
      let count=0,skipped=0,failed=0;
      const keep=[];
      for(const rec of last){
        try{
          const x=await Zotero.Items.getAsync(rec.id);
          if(!running||!eligible(x)||x.key!==rec.key||JSON.stringify(meta(x))!==rec.after){skipped++;continue;}
          for(const tag of rec.add)x.removeTag(tag);
          try{await x.saveTx();}
          catch(err){for(const tag of rec.add)x.addTag(tag,0);throw err;}
          count+=rec.add.length;
        }catch(err){keep.push(rec);Zotero.logError(err);failed++;}
      }
      last=keep;
      return {count,skipped,failed};
    });
  }
  function cancelPending(){for (const handle of pending.values())clearTimeout(handle);pending.clear();}
  function notify(event,type,ids,extra={}){
    if(!running || type!=="item" || !(pref("auto",false)||pref("filing",false)) || !["add","modify"].includes(event))return;
    for(const id of ids){
      if(event==="modify"){
        const was=extra[id]?.old||extra[id]?.changed||{};
        if(!["title","abstractNote","bookTitle","caseName","subject","name"].some(k=>Object.hasOwn(was,k)))continue;
      }
      if(pending.has(id))clearTimeout(pending.get(id));
      pending.set(id,setTimeout(async()=>{
        pending.delete(id);
        try{
          const x=await Zotero.Items.getAsync(id);
          if(!running||!eligible(x))return;
          const row=snapshot(x);
          if(pref("filing",false)&&row.classification.chosen)await fileRows([row],pref("topics",true),true);
          if(pref("auto",false)&&row.hits.some(h=>h.field==="title"&&h.picked))await write([row],true);
        }catch(err){Zotero.logError(err);}
      },1600));
    }
  }
  async function pdf(row){
    const x=await Zotero.Items.getAsync(row.id);
    if(!canSave(x,row))return false;
    const a=await x.getBestAttachment();
    if(!a||a.attachmentContentType!=="application/pdf"||!(await a.fileExists()))return false;
    const text=String(await a.attachmentText||"").slice(0,60000).split(/\n\s*(?:references|参考文献)\s*\n/i)[0];
    if(!text.trim())return false;
    const extra=FT.propose({title:"",abstract:text,tags:row.meta.tags},rules);
    merge(row,extra.map(h=>({...h,field:"PDF",picked:false})));
    return true;
  }
  function merge(row,more){
    const blocked=blockedFor(row.key);
    for(const hit of personal.project(more,row.meta,blocked))if(!row.hits.some(h=>h.tag===hit.tag))row.hits.push(hit);
  }
  async function ai(row,url,model,key,signal){
    const source=rules;
    const headers={"Content-Type":"application/json"};
    if(key)headers.Authorization="Bearer "+key;
    const response=await fetch(url,{method:"POST",headers,redirect:"error",credentials:"omit",cache:"no-store",
      body:JSON.stringify(FT.body(row.meta,source,model)),signal});
    if(!response.ok)throw new Error("HTTP "+response.status);
    const data=await response.json();
    if(source!==rules||!running||signal.aborted)return;
    merge(row,FT.validateModel(data.choices[0].message.content,row.meta,source));
  }
  function start(id){
    running=true;
    rules=FT.compile(getVocab());
    editsKey=personalKey();
    ignored=tagSet("synonymIgnoresV1",editsKey);
    edits=FTPersonal.empty();
    try{edits=FTPersonal.validate(JSON.parse(pref(editsKey,JSON.stringify(edits))));}
    catch(err){Zotero.logError(err);}
    revision++;
    updateIndex();
    publish([],false,true);
    try{learn();}catch(e){Zotero.logError(e);}
    try{FTInline.start(id,{display,resolveTag,fastSelection:()=>option("fastSelection"),t,preview,eligible,beginEdit,dismiss});}catch(e){Zotero.logError(e);}
    for(const [key,topic,label] of [["class",null,t("建议分类","Suggested category")],["topics",true,t("研究问题","Research topics")],["features",false,t("特征标签","Feature tags")]]){
      const k=FTCompat.column({dataKey:"facetTags"+key,label,pluginID:id,enabledTreeIDs:["main"],
        dataProvider:item=>{
          try{
            const memo=preview(item);
            if(!memo)return "";
            const m=memo.meta;
            if(topic===null){
              memo.category??=classify(m,memo.hits);
              return memo.category.name||t("待判断","Review");
            }
            const compact=tag=>topic?tag.split("/")[1]:tag;
            const saved=m.tags.filter(tag=>activeTags.has(tag)&&FT.isTopic(tag)===topic).map(compact).sort();
            const extra=memo.hits.filter(h=>h.topic===topic&&h.picked).map(h=>"◇ "+compact(h.tag));
            return [...saved,...extra].join(" · ");
          }catch{return "";}
        }});
      columns.push(k);
    }
    const label=t("FacetTags · 文献分类与标签…","FacetTags · Classify & tag…");
    const open=(w,items,tools)=>{
      if(!w||w.closed||!FTCompat.library(w))return;
      const selected=items??w.ZoteroPane.getSelectedItems();
      openFacetPanel(w,Array.from(selected||[]).filter(eligible),publicApi,tools);
    };
    if(!Zotero.MenuManager?.registerMenu)FTCompat.legacyMenus(label,open);
    else for(const [n,target] of ["main/menubar/tools","main/library/item"].entries()){
      const handle=Zotero.MenuManager.registerMenu({menuID:"facettags-"+n,pluginID:id,target,menus:[{
        menuType:"menuitem",
        onShowing(_e,c){c.menuElem.setAttribute("label",label);},
        onCommand(e,c){
          const node=c.menuElem||e.target;
          open(node?.ownerDocument?.defaultView||node?.documentGlobal||node?.ownerGlobal||Zotero.getMainWindow(),c.items,n===0);
        }
      }]});
      menus.push(handle);
    }
    observer=Zotero.Notifier.registerObserver({notify(event,type,ids,extra){
      if(type==="tab"){
        if(event==="select")FTInline.tabSelected();
        return;
      }
      // A PDF's last page, annotation and attachment updates do not change
      // the parent paper's title, abstract or tags. Keep unknowns on the safe path.
      if((type==="item"||type==="item-tag")&&["add","modify","remove"].includes(event)){
        ids=ids.filter(id=>{
          try{
            const x=Zotero.Items.get(type==="item"?id:Number(String(id).split("-")[0]));
            return !x||x.libraryID===Zotero.Libraries.userLibraryID&&x.isRegularItem();
          }catch{return true;}
        });
        if(!ids.length)return;
      }
      const itemID=id=>type==="item"?Number(id):Number(String(id).split("-")[0]);
      if(type==="item-tag"&&(event==="remove"||event==="modify"))for(const id of ids){
        const tag=event==="modify"?extra?.[id]?.old?.tag:extra?.[id]?.tag;
        if(typeof tag!=="string"||!tag)continue;
        let x;
        try{x=Zotero.Items.get(itemID(id));}catch{continue;}
        if(!eligible(x)||editing.has(x)||x.hasTag(tag))continue;
        const hidden=tagSet("dismissed",x.key);
        remember(hidden,tag);saveSet("dismissed",x.key,hidden);
        forgetAutomatic(x,tag);previewCache.delete(x);
      }
      if(learner&&["add","modify","remove","trash","delete","restore"].includes(event))
        learner.enqueue(ids.map(itemID));
      if(type==="item-tag"||type==="item")FTInline.changed();
      notify(event,type,ids,extra);
    }},["item","item-tag","tab"],"facettags");
  }
  function stop(){
    running=false;cancelPending();reviewers.clear();review([]);learner?.stop();learner=null;publish([]);
    if(observer)Zotero.Notifier.unregisterObserver(observer);
    for(const close of [...panels])close();
    FTCompat.stopMenus();FTInline.stop();
    for(const k of menus.splice(0))if(k)Zotero.MenuManager.unregisterMenu(k);
    for(const k of columns.splice(0))if(k)FTCompat.removeColumn(k);
    last=[];
  }
  const publicApi={start,stop,t,display,resolveTag,editVocabulary,watchReview,learningStatus,pref,option,getVocab,saveRules,snapshot,write,undo,pdf,ai,panels,eligible,beginEdit,dismiss,
    fileRows,rootName,template,setOption,settingsChanged,search:(r,q)=>FTVocab.search(personal.expand(r),q,lookup),badges:r=>FTInline.labels(r.meta.tags.map(resolveTag),r.hits,activeTags,learnedRoles),
    categories:()=>rules.filter(r=>r.category).map(r=>r.tag.split("/")[1]),
    undoCount:()=>last.length,all:async()=>(await Zotero.Items.getAll(Zotero.Libraries.userLibraryID,true,false)).filter(eligible)};
  return publicApi;
})();
function install(){}
function uninstall(){}
async function startup({id}){
  await Zotero.initializationPromise;
  FTApp.start(id);
  await FTSettings.start(id,FTApp);
}
function shutdown(){FTSettings.stop();FTApp.stop();}
function onMainWindowLoad({window}){FTCompat.attachMenus(window);FTInline.connect(window);}
function onLibraryViewLoad({window}){FTInline.connect(window);}
function onLibraryViewUnload({window,libraryView}){FTInline.dropView(window,libraryView);}
function onMainWindowUnload({window}){FTCompat.detachMenus(window);FTInline.disconnect(window);}
