// SPDX-License-Identifier: MPL-2.0
// Offline suggestions are proposals, not rules. Match explicit definitions
// and known equivalents, never similarity scores or mere co-occurrence.
const FTSynonyms=(()=>{
  const key=FTAdaptive.identity;
  const leaf=s=>FT.safeTag(s)?s.split("/")[1]:s;
  const han=s=>/\p{Script=Han}/u.test(s);
  const literal=s=>typeof s==="string"&&s.length>=2&&s.length<=64&&/\p{L}/u.test(s)
    &&!/[=<>|/\\\x00-\x1f\x7f,，、;；]/.test(s);
  // Preferred Chinese, preferred English, then optional alternate forms.
  // A leading abbreviation is also the preferred English label.
  const glossary=[
    ...FT_TECHNIQUES.split("\n").map(line=>line.split(/\s*=\s*|\s*\|\s*/)),
    ...('LLM|large language model|LLMs|大语言模型|大型语言模型\n'+
    'CNN|convolutional neural network|卷积神经网络\nGNN|graph neural network|图神经网络\n'+
    'SVM|support vector machine|支持向量机\nRAG|retrieval augmented generation|检索增强生成\n'+
    'NLP|natural language processing|自然语言处理\nLSTM|long short-term memory|长短期记忆网络\n'+
    'PINN|physics-informed neural network|物理信息神经网络\n'+
    'DFT|density functional theory|密度泛函理论\nMRI|magnetic resonance imaging|磁共振成像\n'+
    'PCR|polymerase chain reaction|聚合酶链式反应\nRNA-seq|RNA sequencing|RNA测序\n'+
    'GWAS|genome-wide association study|全基因组关联研究\n'+
    'SOH|state of health|健康状态\nSOC|state of charge|荷电状态\nRUL|remaining useful life|剩余使用寿命\n'+
    '人工智能|artificial intelligence|AI\n机器学习|machine learning|ML\n深度学习|deep learning|DL\n强化学习|reinforcement learning\n'+
    '迁移学习|transfer learning\n自监督学习|self-supervised learning\n联邦学习|federated learning\n'+
    '生成式人工智能|generative artificial intelligence|generative AI\n知识图谱|knowledge graph\n'+
    '贝叶斯优化|Bayesian optimization|Bayesian optimisation\n计算机视觉|computer vision\n'+
    '单细胞测序|single-cell sequencing\n空间转录组学|spatial transcriptomics\n蛋白质组学|proteomics\n'+
    '代谢组学|metabolomics\n免疫治疗|immunotherapy\n生物标志物|biomarker\n'+
    '随机对照试验|randomized controlled trial|randomised controlled trial|RCT\n系统综述|systematic review\n'+
    '荟萃分析|meta-analysis|元分析\n队列研究|cohort study\n生存分析|survival analysis\n'+
    '因果推断|causal inference\n双重差分|difference in differences|差分中的差分\n'+
    '回归不连续设计|regression discontinuity design|断点回归设计\n社会网络分析|social network analysis\n'+
    '结构方程模型|structural equation model\n质性研究|qualitative research\n'+
    '气候变化|climate change\n生物多样性|biodiversity\n碳中和|carbon neutrality\n'+
    '生命周期评价|life cycle assessment|生命周期评估\n遥感|remote sensing\n'+
    '有限元法|finite element method|FEM\n分子动力学|molecular dynamics\n'+
    '层状氧化物|layered oxide\n金属氧化物|metal oxide\n过渡金属|transition metal\n'+
    '氧化物正极|oxide cathode\n层状正极|layered cathode\n晶格氧|lattice oxygen\n'+
    '结构稳定性|structural stability\n氧化还原活性|redox activity\n氧化还原化学|redox chemistry\n'+
    '钠离子电池|sodium-ion battery|Na-ion battery|SIBs|NIBs\n锂离子电池|lithium-ion battery|Li-ion battery|LIBs\n'+
    '固态电解质|solid electrolyte\n电荷转移|charge transfer\n氧空位|oxygen vacancy\n'+
    '氧氧化还原|oxygen redox\n阴离子氧化还原|anionic redox\n电压衰减|voltage decay|voltage fade\n'+
    '循环稳定性|cycling stability\n离子扩散|ion diffusion\n相变|phase transition\n'+
    '催化剂|catalyst\n电催化|electrocatalysis\n光催化|photocatalysis\n钙钛矿|perovskite')
      .split("\n").map(s=>s.split("|"))
  ];
  const acronym=s=>/^[A-Z]{3,9}s?$/.test(s);
  const english=s=>/^[A-Za-z][A-Za-z -]{3,55}$/.test(s)&&s.split(/\s+/).length<=6;
  const chinese=s=>/^[\p{Script=Han}]{2,16}$/u.test(s);
  function expansion(text,abbr){
    const short=abbr.replace(/s$/,"");
    const words=text.split(/[\s-]+/).slice(-12);
    for(let i=words.length-1;i>=0;i--){
      const parts=words.slice(i);
      if(/^(of|and|the|for|in|to)$/i.test(parts[0]))continue;
      const initials=parts.filter(w=>!/^(of|and|the|for|in|to)$/i.test(w)).map(w=>w[0]).join("");
      if(initials.toUpperCase()===short&&parts.length>=3)return parts.join(" ");
      if(initials.length>short.length)break;
    }
    return "";
  }
  function definitions(meta){
    const pairs=new Map();
    function add(a,b,reason,third=""){
      if(!literal(a)||!literal(b)||key(a)===key(b))return;
      const id=JSON.stringify([reason,key(a),key(b),third&&key(third)]);
      pairs.set(id,{a,b,reason,third});
    }
    for(const raw of [(meta.title||"").slice(0,520),(meta.abstract||"").slice(0,2800)]){
      if(!/[（(]/.test(raw))continue;
      const text=raw.normalize("NFKC").replace(/<[^>]{1,150}>/g,"").replace(/[‐‑–—]/g,"-");
      for(const m of text.matchAll(/\(([^()]{2,64})\)/g)){
        const prefix=text.slice(Math.max(0,m.index-96),m.index).trimEnd();
        const inside=m[1].trim();
        const zh=prefix.match(/[\p{Script=Han}]{2,24}$/u)?.[0]?.split(/(?:研究了|采用|通过|基于|利用|关于|使用|称为|观察到|[的与及和对在])/u).pop();
        const en=prefix.match(/[A-Za-z][A-Za-z -]*$/)?.[0]?.trim();
        const triple=inside.match(/^([A-Za-z][A-Za-z -]{4,49}),\s*([A-Z]{3,9}s?)$/);
        if(triple&&zh&&chinese(zh)&&expansion(triple[1],triple[2])&&
            key(expansion(triple[1],triple[2]))===key(triple[1])){
          add(zh,triple[1],"triple",triple[2]);
        }else if(en&&acronym(inside)){
          const long=expansion(en,inside);
          if(long)add(inside,long,"abbr");
        }else if(en&&acronym(en.split(" ").at(-1))&&english(inside)){
          const short=en.split(" ").at(-1),long=expansion(inside,short);
          if(long&&key(long)===key(inside))add(short,long,"abbr");
        }else if(zh&&chinese(zh)&&english(inside)){
          add(zh,inside,"paired");
        }else if(en&&chinese(inside)){
          const tail=en.split(/\s+(?:and|of|with|for|the|using|on|in)\s+/i).at(-1);
          if(english(tail))add(inside,tail,"paired");
        }else if(zh&&chinese(zh)&&acronym(inside)){
          add(zh,inside,"paired");
        }
        if(pairs.size>=8)return pairs;
      }
    }
    return pairs;
  }
  const spelling=s=>FT.canon(s).replace(/\b(behavi|tum|col|lab)our/g,"$1or")
    .replace(/\bmodelling\b/g,"modeling").replace(/\boptimisation\b/g,"optimization")
    .replace(/\b(random|normal|standard|character|regular)is(ation|ed|ing|e)\b/g,"$1iz$2")
    .replace(/\bcentre\b/g,"center");
  const familyByTerm=new Map();
  for(const row of glossary)for(const word of row)familyByTerm.set(key(word),row);
  const byScore=(a,b)=>b.score-a.score||a.id.localeCompare(b.id);
  const signature=words=>JSON.stringify([...new Set(words.map(key))].sort());
  function createIndex(){
    const docs=new Map(),native=new Map(),pairs=new Map();
    function remove(map,k){
      const entry=map.get(k);
      if(entry&&!--entry.n)map.delete(k);
    }
    function update(id,m){
      const old=docs.get(id);
      if(old){
        for(const tag of old.tags)remove(native,tag);
        for(const k of old.pairs)remove(pairs,k);
        docs.delete(id);
      }
      if(!m)return;
      const tags=new Set((m.tags||[]).slice(0,64).filter(t=>literal(leaf(t))));
      const defs=definitions(m);
      if(!tags.size&&!defs.size)return;
      for(const t of tags){
        if(!native.has(t))native.set(t,{n:0});
        native.get(t).n++;
      }
      for(const [k,d] of defs){
        if(!pairs.has(k))pairs.set(k,{...d,n:0});
        pairs.get(k).n++;
      }
      docs.set(id,{tags,pairs:[...defs.keys()]});
    }
    function* rank(learned,{rules,edits,zh,ignored=new Set()}){
      // Index by normalized forms. No all-pairs comparison, neural model,
      // PDF access or additional Zotero query, even for large tag libraries.
      const forms=new Map(),spelled=new Map(),qualified=new Map(),ambiguous=new Set();
      const hidden=new Set(edits.hidden.map(key)),groups=new Map(),targets=new Map();
      const candidates=new Map(),definitionsByShort=new Map();
      let tick=0;
      function record(word,n=0,source=""){
        const k=key(word);
        if(!k||hidden.has(k))return;
        if(source&&FT.safeTag(source)){
          const facet=FT.canon(source.split("/")[0]);
          if(qualified.has(k)&&qualified.get(k)!==facet)ambiguous.add(k);
          qualified.set(k,facet);
        }
        if(!n)return;
        if(!forms.has(k))forms.set(k,{word,n,variants:new Set()});
        const f=forms.get(k);
        if(n>f.n){f.word=word;f.n=n;}
        f.variants.add(word);
        if(/^[a-zA-Z][a-zA-Z -]{4,60}$/.test(word)&&!/[A-Z]{2}/.test(word)){
          const form=key(spelling(word));
          if(!spelled.has(form))spelled.set(form,new Set());
          spelled.get(form).add(word);
        }
      }
      for(const g of edits.groups){
        for(const word of [g.name,...g.aliases])groups.set(key(word),g);
        if(++tick%16===0)yield;
      }
      for(const r of rules){
        if(r.category)continue;
        const name=leaf(r.tag);
        if(!literal(name))continue;
        record(name,0,r.tag);targets.set(key(name),name);
        if(++tick%48===0)yield;
      }
      for(const [raw,{n}] of native){
        record(leaf(raw),n,raw);
        if(++tick%32===0)yield;
      }
      for(const e of learned){
        record(e.word,e.n);
        if(++tick%32===0)yield;
      }
      function propose(raw,preferred,reason,n=0){
        const words=[...new Set(raw)].filter(literal);
        if(words.length<2||words.length>12)return;
        const ids=[...new Set(words.map(key))];
        if(ids.some(k=>hidden.has(k)||ambiguous.has(k)))return;
        const parents=[...new Set(ids.map(k=>groups.get(k)).filter(Boolean))];
        if(parents.length>1)return;
        const prior=parents[0];
        const seen=ids.map(k=>forms.get(k)).filter(Boolean);
        const existing=ids.filter(k=>forms.has(k)||targets.has(k));
        if(!seen.length&&existing.length<2)return;
        // A lone two-letter label is too ambiguous to expand in isolation.
        if(seen.length===1&&/^[A-Z]{2}$/.test(seen[0].word)&&existing.length<2)return;
        const name=prior?.name||preferred;
        const aliases=words.filter(s=>s!==name&&!groups.has(key(s)));
        if(!aliases.length||aliases.length+(prior?.aliases.length||0)>32)return;
        if(prior&&!aliases.some(a=>forms.has(key(a))))return;
        const id=signature([name,...aliases]);
        if(ignored.has(id))return;
        const extra=existing.length<2&&reason==="glossary"&&!prior;
        const score=(extra?0:1000)+(reason==="triple"?500:reason==="verified"?450:reason==="glossary"?300:reason==="abbr"?260:reason==="spelling"?210:180)
          +Math.min(100,seen.reduce((sum,e)=>sum+e.n,0))+Math.min(n,10);
        const entry={id,name,aliases,previous:prior?.name||"",reason,n,extra,score};
        if(!candidates.has(id)||candidates.get(id).score<score)candidates.set(id,entry);
        if(candidates.size>320){
          const top=[...candidates.values()].sort(byScore).slice(0,160);
          candidates.clear();
          for(const e of top)candidates.set(e.id,e);
        }
      }
      // Reject conflicting expansions before the glossary gets to use a short
      // form. Chinese and English definitions alone need not be a conflict.
      function registerDefinition(short,long){
        const k=key(short),slot=k+(han(long)?":zh":":en"),v=key(long);
        const old=definitionsByShort.get(slot),family=familyByTerm.get(k);
        if(old&&old!==v||family&&!family.some(s=>key(s)===v))ambiguous.add(k);
        definitionsByShort.set(slot,v);
      }
      for(const {a,b,reason,third} of pairs.values()){
        if(third){registerDefinition(third,a);registerDefinition(third,b);}
        else if(reason==="abbr")registerDefinition(a,b);
        else if(acronym(b))registerDefinition(b,a);
        if(++tick%32===0)yield;
      }
      // If both sides of a definition are in a trusted bilingual family,
      // offer one decision covering the observed spellings and the standard
      // label. Drop an ambiguous abbreviation without discarding its siblings.
      const evidence=new Map();
      for(const {a,b,n,third} of pairs.values()){
        const family=familyByTerm.get(key(a));
        if(!third&&family&&familyByTerm.get(key(b))===family){
          const keys=[key(a),key(b)];
          if(!keys.some(k=>hidden.has(k)||ambiguous.has(k))&&
             keys.some(k=>forms.has(k))&&(n>=2||keys.every(k=>forms.has(k)||targets.has(k)))){
            if(!evidence.has(family))evidence.set(family,{keys:new Set(),max:0});
            const e=evidence.get(family);
            for(const k of keys)e.keys.add(k);
            // Different definitions may come from the same papers. Do not sum.
            e.max=Math.max(e.max,n);
          }
        }
        if(++tick%32===0)yield;
      }
      for(const row of glossary){
        const preferred=zh||!han(row[0])?row[0]:row[1];
        const available=row.filter(w=>!hidden.has(key(w))&&!ambiguous.has(key(w)));
        if(available.includes(preferred)){
          const existing=available.filter(w=>targets.has(key(w)));
          const name=existing.length===1?targets.get(key(existing[0])):preferred;
          const e=evidence.get(row);
          const present=available.map(w=>forms.get(key(w))?.word||groups.get(key(w))?.name||
            targets.get(key(w))||(e?.keys.has(key(w))?w:"")).filter(Boolean);
          if(present.some(s=>key(s)!==key(name)))propose([name,...present],name,e?"verified":"glossary",e?.max||0);
        }
        if(++tick%12===0)yield;
      }
      for(const {a,b,reason,n,third} of pairs.values()){
        const ka=key(a),kb=key(b);
        const anchored=k=>forms.has(k)||targets.has(k)||groups.has(k);
        const both=anchored(ka)&&anchored(kb);
        if(third){
          const kt=key(third);
          if([ka,kb,kt].filter(anchored).length>=2||n>=2){
            const name=targets.get(kt)||targets.get(ka)||targets.get(kb)||third;
            propose([name,forms.get(ka)?.word||a,forms.get(kb)?.word||b,third],name,reason,n);
          }
          if(++tick%16===0)yield;
          continue;
        }
        // A parenthetical aside can be a qualifier rather than a translation.
        // Require two labels, or repetition in two separate papers.
        const left=familyByTerm.get(ka),right=familyByTerm.get(kb);
        if(left&&left===right&&evidence.has(left)){if(++tick%16===0)yield;continue;}
        const conflict=left&&right&&left!==right;
        if(!conflict&&(both||n>=2&&(anchored(ka)||anchored(kb)))){
          const name=targets.get(ka)||targets.get(kb)||(reason==="abbr"||zh?a:b);
          propose([name,forms.get(ka)?.word||a,forms.get(kb)?.word||b],name,reason,n);
        }
        if(++tick%16===0)yield;
      }
      for(const variants of spelled.values()){
        if(variants.size>=2&&variants.size<=8){
          const words=[...variants].sort((a,b)=>a.length-b.length||a.localeCompare(b));
          if(new Set(words.map(w=>w.toLowerCase())).size>1)
            propose(words,targets.get(key(words[0]))||words[0],"spelling");
        }
        if(++tick%32===0)yield;
      }
      const out=[],used=new Set();
      // Keep at most one decision for each spelling in a single review pass.
      for(const e of [...candidates.values()].sort(byScore)){
        const keys=[e.name,...e.aliases].map(key);
        if(keys.some(k=>used.has(k)))continue;
        for(const k of keys)used.add(k);
        out.push(e);
        if(out.length===48)break;
      }
      return out;
    }
    return {update,rank};
  }
  return {createIndex,definitions};
})();
