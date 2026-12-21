// SPDX-License-Identifier: MPL-2.0
// All exports here are pure. Templates contain text only, never executable patterns.
const FTVocab=(()=>{
  function pack(text){
    FT.compile(text);
    return JSON.stringify({format:"FacetTags",version:1,rules:text},null,2);
  }
  function unpack(raw){
    if(typeof raw!=="string"||raw.length>410000)throw Error("Size");
    const x=JSON.parse(raw.replace(/^\uFEFF/,""));
    if(!x||x.format!=="FacetTags"||x.version!==1||typeof x.rules!=="string")throw Error("FacetTags v1");
    FT.compile(x.rules);
    return x.rules;
  }
  function combine(current,source){
    const lines=current.trim()?current.trim().split("\n"):[];
    const index=new Map();
    function key(s){return FT.canon(s.split("=")[0].trim().split("/").map(x=>x.trim()).join("/"));}
    const values=line=>line.includes("=")?line.slice(line.indexOf("=")+1).split("|").map(s=>s.trim()).filter(Boolean):[];
    for(const [i,s] of lines.entries())if(s.trim()&&!s.trim().startsWith("#"))index.set(key(s),i);
    for(const line of source.trim().split("\n")){
      if(!line.trim()||line.trim().startsWith("#"))continue;
      const k=key(line);
      if(!index.has(k)){index.set(k,lines.length);lines.push(line);continue;}
      const i=index.get(k),old=lines[i],before=values(old);
      const more=values(line).filter(v=>!before.includes(v)&&v!=="~");
      if(more.length)lines[i]=old.split("=")[0].trim()+" = "+[...new Set([...before,...more])].join(" | ");
    }
    const out=lines.join("\n");
    FT.compile(out);
    return out;
  }
  function aliases(rules){
    // Exact matches only. Ambiguous forms and canonical tags themselves are protected.
    const reserved=new Set(rules.map(r=>FT.canon(r.tag)));
    const mapped=new Map();
    for(const r of rules.filter(r=>!r.category))for(const v of r.terms){
      if(v.negative||v.titleOnly||v.val.includes(" & "))continue;
      const k=FT.canon(v.val);
      if(reserved.has(k)||k.length<2)continue;
      // Keep element symbols case-sensitive even for pre-existing tags.
      const symbolic=/^(元素|element)\//i.test(r.tag)&&/^[A-Z][a-z]?$/.test(v.val);
      const prev=mapped.get(k);
      if(prev===null||prev&&prev.tag!==r.tag){mapped.set(k,null);continue;}
      mapped.set(k,{tag:r.tag,symbol:symbolic?v.val:""});
    }
    return mapped;
  }
  function changes(tags,map){
    const out=[];
    for(const name of tags){
      const m=map.get(FT.canon(name));
      if(m&&(!m.symbol||name===m.symbol)&&name!==m.tag)
        out.push({from:name,to:m.tag});
    }
    return out;
  }
  function suggest(metas,rules){
    const known=new Set(rules.flatMap(r=>r.terms.map(v=>FT.canon(v.val))));
    const result=[];
    for(const o of FT.discover(metas)){
      const key=FT.canon(o.word);
      if(known.has(key)||/^(?:ion batteries|et al|results show|this study|we report|this paper|实验结果|研究结果|结果表明|研究方法)$/i.test(key))continue;
      if(result.some(r=>r.count===o.count&&FT.canon(r.word).includes(key)))continue;
      result.push(o);
    }
    return result;
  }
  function keywords(s){
    return FT.canon(s).replace(/高\s*na|富钠|富\s*na|(?:ultra\s*)?high\s+(?:na|sodium)\b|(?:na|sodium)\s+rich\b|rich in sodium/g,"高钠")
      .replace(/层间滑移|层滑移|层板滑移|gliding|slipping/g,"滑移")
      .replace(/液滴状|水滴状|droplet(?: like)?/g,"液滴")
      .replace(/氧氧化还原|阴离子氧化还原|anionic redox|oxygen redox/g,"氧反应")
      .replace(/钴酸锂|licoo2/g,"lco")
      .replace(/\blarge language models?\b|\bllms?\b|大型?语言模型/g,"llm")
      .replace(/\bin situ\b/g,"原位").replace(/\bx ray diffraction\b|x\s*射线衍射/g,"xrd")
      .replace(/\b(?:neutron powder diffraction|powder neutron diffraction)\b|中子粉末衍射|粉末中子衍射/g,"npd")
      .replace(/(原位|operando)(?=[a-z]{2,})/g,"$1 ");
  }
  function query(s){
    const raw=String(s||"").normalize("NFKC").trim().toLowerCase();
    if(/^https?:\/\/(?:dx\.)?doi\.org\/|^10\.\d+\//.test(raw))
      return [raw.replace(/^https?:\/\/(?:dx\.)?doi\.org\//,"")];
    return keywords(raw.replace(/(高钠|富钠|高na)(p2|o3)/g,"$1 $2")
      .replace(/(p2|p3|o3|o2|sb|sn)(?=[一-龥])/g,"$1 ")
      .replace(/(z)\s*相/g,"z相")).split(/[\s,，、]+/).filter(Boolean);
  }
  function buildLookup(rules){
    const map=new Map();
    for(const r of rules){
      if(r.category)continue;
      for(const v of r.terms){
        if(v.negative||v.titleOnly||v.val.includes(" & "))continue;
        const k=keywords(v.val);
        if(!map.has(k))map.set(k,new Set());
        map.get(k).add(r.tag);
      }
    }
    return map;
  }
  function search(row,words,lookup){
    if(!words.length)return true;
    const terms=[...row.meta.tags,...row.meta.tags.map(FT.mappedTag),...row.hits.map(v=>v.tag)];
    const titleTags=[row.meta.title,...terms,...row.hits.map(v=>v.word)].join(" ");
    const fields=[titleTags,row.classification?.name,row.citation,row.key];
    const index=keywords(fields.join(" "));
    return words.every(w=>{
      if(lookup?.has(w)&&terms.some(tag=>lookup.get(w).has(tag)))return true;
      if(/^(?:p[23]|o[236]|op4)$/.test(w)){
        const text=FT.canon(titleTags).replace(/molecular o\s*2|分子氧|分子o2/g,"");
        return new RegExp("(^|[^a-z0-9\\]\\)])"+w+"(?![a-z0-9])","i").test(text);
      }
      if(/^(sb|sn|mg|ni|cu|mn|zn|ti|fe|sc|co|li|ru)$/.test(w)){
        const sym=w[0].toUpperCase()+w.slice(1);
        return new RegExp("(^|[^A-Za-z])"+sym+"(?![a-z])").test(titleTags)||
          FT.canon(row.citation).split(" ")[0]===w;
      }
      if(/^[a-z]{2,}$/.test(w)){
        const exact=new RegExp("(^|[^a-z])"+w+"(?![a-z])").test(index);
        if(exact||lookup?.has(w)||w.length<4)return exact;
      }
      return keywords([titleTags,row.classification?.name,row.key].join(" ")).includes(w)||
        (index.includes(w)&&!(/^[a-z]{2,}$/.test(w)));
    });
  }
  function facets(rows,chosen,confirmed,resolve=tag=>tag){
    const counts=new Map(),match=[];
    for(const row of rows){
      const labels=new Set(row.meta.tags.map(resolve));
      if(!confirmed)for(const h of row.hits)labels.add(resolve(h.tag));
      if(!chosen.every(k=>labels.has(k)))continue;
      match.push(row);
      for(const label of labels)if(!chosen.includes(label))counts.set(label,(counts.get(label)||0)+1);
    }
    return {match,counts:[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
  }
  function classify(meta,rules){
    const general=new Set(["能源材料","Energy storage","人工智能与数据科学","AI and data science","医学与公共卫生","社会与经济"]);
    const hits=FT.propose({...meta,tags:[]},rules.filter(r=>r.category).map(r=>({...r,category:false})));
    for(const h of hits){
      h.name=h.tag.split("/")[1];
      h.priority=(h.field==="title"?200:100)+(general.has(h.name)?0:40)+(h.word.includes(" + ")?20:0);
    }
    hits.sort((a,b)=>b.priority-a.priority||b.score-a.score);
    const ambiguous=hits.length>1&&hits[0].priority===hits[1].priority;
    const top=ambiguous?null:hits[0];
    return {options:hits,ambiguous,name:top?.name||"",chosen:top?.field==="title",field:top?.field||""};
  }
  function plan(r,includeTopics,auto=false){
    if(!r.classification.chosen||!r.classification.name)return [];
    const paths=[[r.classification.name]];
    if(includeTopics){
      const names=[...r.meta.tags.filter(FT.isTopic),...r.hits.filter(h=>h.topic&&h.picked&&(!auto||h.field==="title")).map(h=>h.tag)];
      for(const name of [...new Set(names.filter(FT.safeTag).map(s=>s.split("/")[1]))].slice(0,2))paths.push([r.classification.name,name]);
    }
    return paths;
  }
  return {pack,unpack,combine,aliases,changes,suggest,search,query,buildLookup,facets,classify,plan};
})();
