// SPDX-License-Identifier: MPL-2.0
// Library-local edits live separately from both the learned cache and rule text.
// All spellings are literals. They never become executable rules or remote input.
const FTPersonal=(()=>{
  const id=FTAdaptive.identity;
  const empty=()=>({hidden:[],groups:[]});
  function word(raw){
    if(typeof raw!=="string")throw Error("word");
    const s=raw.normalize("NFC").trim();
    if(!s||s.length>64||!/\p{L}/u.test(s)||/[=<>|/\\\x00-\x1f\x7f,，、;；]/.test(s))throw Error("word");
    return s;
  }
  function validate(source){
    const data=empty(),owner=new Set();
    if(!Array.isArray(source?.hidden)||!Array.isArray(source?.groups))throw Error("data");
    for(const raw of source.hidden){
      const s=word(raw),k=id(s);
      if(!owner.has(k))data.hidden.push(s);
      owner.add(k);
    }
    for(const entry of source.groups){
      const name=word(entry.name);
      if(!Array.isArray(entry.aliases))throw Error("data");
      const aliases=[...new Set(entry.aliases.map(word))].filter(s=>s!==name);
      if(!aliases.length)throw Error("empty");
      if(aliases.length>32)throw Error("max");
      const keys=new Set([name,...aliases].map(id));
      for(const k of keys){
        if(owner.has(k))throw Error("conflict");
        owner.add(k);
      }
      data.groups.push({name,aliases});
    }
    if(owner.size>1024||JSON.stringify(data).length>48000)throw Error("max");
    return data;
  }
  function choices(data,rec){
    const current=rec.previous&&data.groups.find(g=>g.name===rec.previous);
    if(rec.previous&&!current)throw Error("stale");
    return [...new Set([rec.name,...rec.aliases,...(current?.aliases||[])])];
  }
  // Only the displayed preferred name is user input. Rebuild the full set
  // from the live recommendation, including earlier manual spellings.
  function approval(data,rec,choice={kind:"term",value:rec.name}){
    const names=choices(data,rec);
    if(choice?.kind!=="custom"&&(choice?.kind!=="term"||!names.includes(choice.value)))throw Error("stale");
    const name=word(choice.value);
    return {action:"merge",name,previous:rec.previous,aliases:names.filter(x=>x!==name)};
  }
  function change(current,edit){
    const {hidden,groups}=validate(current);
    if(edit.action==="hide")hidden.push(word(edit.word));
    else if(edit.action==="restore"){
      const i=hidden.indexOf(edit.word);
      if(i<0)throw Error("stale");
      hidden.splice(i,1);
    }else if(edit.action==="merge"||edit.action==="split"){
      let i=groups.length;
      if(edit.previous||edit.action==="split"){
        i=groups.findIndex(g=>g.name===edit.previous);
        if(i<0)throw Error("stale");
        groups.splice(i,1);
      }
      if(edit.action==="merge"){
        // Renaming the preferred spelling should not drop papers whose only
        // evidence was the old name. The aliases remain editable afterwards.
        const aliases=edit.previous&&edit.name!==edit.previous?[...edit.aliases,edit.previous]:edit.aliases;
        groups.splice(i,0,{name:edit.name,aliases});
      }
    }else throw Error("action");
    return validate({hidden,groups});
  }
  function compile(data,known,adaptive){
    const hidden=new Set(data.hidden.map(id)),names=new Map(),terms=[];
    const excluded=new Set(hidden);
    if(adaptive)for(const group of data.groups){
      // Reuse a uniquely named existing facet when the canonical name matches.
      const tag=FTEditor.resolve(group.name,null,known);
      const words=[group.name,...group.aliases];
      const rule={tag,words};
      for(const text of words){
        const key=id(text);
        excluded.add(key);
        names.set(key,rule);
        // Match only literal text and regular plurals. Protect case-sensitive
        // symbols from spurious lowercase matches inside ordinary text.
        const exact=/^(?:[A-Z][a-z]?|[A-Z][a-z]?\d+|[A-Za-z0-9.-]*[A-Z][a-z]?\d+[A-Za-z0-9.-]*)$/.test(text);
        terms.push({word:text,exact,key:id(tag),target:tag});
      }
    }
    const group=tag=>names.size?names.get(id(tag)):undefined;
    const resolve=tag=>group(tag)?.tag||tag;
    const denied=tag=>hidden.size>0&&hidden.has(id(tag));
    const protectedNames=tag=>group(tag)?.words||[tag];
    // Keep saved spellings visible to the inline editor. Equivalence is only
    // used for matching, search, and suggestions, never to rename a saved tag.
    function project(hits,meta,blocked){
      if(!names.size&&!hidden.size)return hits.filter(h=>!blocked(h.tag));
      const seen=new Set(meta.tags.map(resolve)),out=[];
      for(const hit of hits){
        const g=group(hit.tag);
        if(denied(hit.tag)||blocked(hit.tag))continue;
        if(!g){out.push(hit);continue;}
        if(seen.has(g.tag)||blocked.local(g.tag))continue;
        seen.add(g.tag);
        out.push({...hit,tag:g.tag,topic:FT.isTopic(g.tag),learned:true,merged:true});
      }
      return out;
    }
    function expand(row){
      if(!names.size)return row;
      const words=new Set();
      for(const tag of [...row.meta.tags,...row.hits.map(h=>h.tag)]){
        const g=group(tag);
        if(g)for(const s of g.words)words.add(s);
      }
      if(!words.size)return row;
      return {...row,meta:{...row.meta,tags:[...row.meta.tags,...words]}};
    }
    return {excluded,terms,resolve,denied,group,protectedNames,project,expand};
  }
  return {validate,empty,choices,approval,change,compile};
})();
