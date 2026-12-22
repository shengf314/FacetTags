// SPDX-License-Identifier: MPL-2.0
// Pure, offline learning. The index is not a list of executable vocabulary rules.
// Each paper contributes at most one vote per normalized term.
const FTAdaptive=(()=>{
  const limit=768,perPaper=6;
  const capacity=count=>Math.min(limit,128+64*Math.floor(count/80));
  const kinds=["","method","metric","subject","structure","topic","context","theme"];
  const evidence=role=>Math.max(0,kinds.indexOf(role))<<3;
  function majority(e){
    let best=1,second=0,role="";
    for(const [name,count] of e.roles||[]){
      if(count>best){second=best;best=count;role=name;}
      else second=Math.max(second,count);
    }
    return second<best?role:"";
  }
  const splitTag=name=>FT.safeTag(name)?FT.mappedTag(name).split("/")[1]:name;
  // Fold regular English noun endings in learned entries only. Never stem
  // case-sensitive chemical notation, acronyms or the user's stored labels.
  function singular(name){
    return name.replace(/\b[A-Za-z][a-z]{3,}s$/,word=>{
      if(/(?:ss|us|is|ous|ics|ness|ses|xes|zes|ches|shes)$/.test(word))return word;
      return /[^aeiou]ies$/.test(word)?word.slice(0,-3)+"y":word.slice(0,-1);
    });
  }
  function spellings(term){
    const word=term.word;
    if(term.exact)return [word];
    const one=singular(word);
    if(!/\b[A-Za-z][a-z]{3,}$/.test(one)||/s$/.test(one))return [word];
    return [one,/[^aeiou]y$/.test(one)?one.slice(0,-1)+"ies":one+"s"];
  }
  const identity=name=>FT.canon(singular(splitTag(name))).replace(/\s+/g,"");
  const clean=s=>FTFacets.compact(String(s||"").normalize("NFKC").replace(/<[^>]{1,150}>/g,"")
    .replace(/[\u2010-\u2015\u2212]/g,"-").replace(/\s+/g," ").trim());
  const common=new Set(("a an and the in of to for by on from how into using with without between through beyond via based under over within toward towards new novel first two one case data study studies approach approaches analysis analyses modeling modelling research review effects effect role comparison development advances progress recent controlled performance improved improving high low highly improved insights methods method results impact implications characterization different general efficient enhanced enhancing design understanding design features properties emerging challenges evidence mechanism mechanisms perspective synthesis applications application evaluation investigation investigations dynamics behavior behaviour system systems materials process processes changes change model models potential assessment observations proposed influence title article articles reports report paper papers work works introduction strategies strategy using simulation experimental experiment experiments published online supplementary supplement information correction letter preprint unknown anonymous untitled pdf doi isbn issn full text abstract background conclusion objectives discussion supporting findings elsevier science nature journal international proceedings important read todo library conference et al via towards providing across during at or is are as can we our on this that not other several comprehensive various novel latest real-time towards observation determination approach introduction preparation investigations engineering experiments conclusion results property measurements measurement enhancement advanced significantly comparative revealed reveals highly scalable fast large higher lower superior better practical facile stable long-term further insight focus related enabling enable enables enabled achieving achieve achieved rational promising toward various advancement novel material fundamental optimization promoting exploiting unlocking tailoring boosting effective long".split(" ")));
  const generic=/^(?:硕士|博士|核心|标签|作者|全文|下载|摘要|文献|未读|已读|笔记|收藏|论文|附件|资料|待办|待读|重要|相关|研究|基于|通过|系统|新型|一种|方法|应用|分析|综述|进展|策略|技术|作用|影响|实验|结果|发现|模型|材料|理论|机制|过程|特性|问题|变化|性能|不同|设计|报道|制备|改进|发展|更新|管理|优化|趋势|实现|创新|探讨|评价|现状|前景|观察|提出|对比|关系|表明|显示|测定|反应|提高|高效|增强|改善|检测|评估|控制|研究生|关键词|未分类|课题组|编辑|计算|重要性|可行性)$/;
  const weakSingle=/^(?:structural|chemical|reversible|electrochemical|electrode|cathode|anode|transition|learning|structure|metal|oxide|regulation|chemistry|discovery|activity|reaction|framework|substitution|screening|layered|kinetics|interlayer|interface|molecular|biological|clinical|medical|social|economic|education|treatment|patients?|network|language|experimental|numerical|response|function|formation|efficient|knowledge|physical|mechanical|interaction|mechanism|detection|expression|performance|sustainable|environmental|application|correlation|prediction)s?$/i;
  function fragment(s){
    return /^(?:[A-Z][a-z]\d+|[A-Z]\d+-(?:[A-Z][a-z]?){1,3}|(?:[A-Z][a-z]){2}|[A-Z][a-z][A-Z]O)$/.test(s)||
      /^(?:high-performance\b|reversible anionic$|sodium (?:manganese|transition)$|layered (?:sodium|transition)$)|-(?:type|driven)$/i.test(s);
  }
  function valid(s){
    if(/-(?:based|free|assisted|induced|enhanced|enabled|related)$/i.test(s))return false;
    if(s.length<2||s.length>34||!(/[\p{L}]/u.test(s))||/[=<>/|\\\x00-\x1f]/.test(s))return false;
    if(!/^[\p{L}\d][\p{L}\d +.-]*[\p{L}\d+]$/u.test(s)||/^(https?|www|fig[0-9]*|table|vol|pmid)\b/i.test(s))return false;
    return !generic.test(s)&&!common.has(s.toLowerCase());
  }
  // Reserve all known names and literal spellings, even if the label has
  // exclusions or only applies to titles. A learned entry must not undo them.
  function reserved(rules){
    const keys=new Set();
    for(const r of rules){
      keys.add(identity(r.tag));
      for(const t of r.terms)for(const v of t.val.split(" & "))keys.add(identity(v));
    }
    return keys;
  }
  function covered(e,exclude){
    if(exclude.has(e.key))return true;
    if(/^[A-Z]{2,10}s$/.test(e.word)&&exclude.has(e.key.slice(0,-1)))return true;
    const genericSuffix=e.word.match(/^(.+?) (?:batter(?:y|ies)|models?|systems?|methods?|techniques?)$/i);
    return !!genericSuffix&&exclude.has(identity(genericSuffix[1]));
  }
  const title=1,tag=2,strong=4;
  let segmenter;
  function extract(m){
    const result=new Map();
    function take(term,flags){
      if(!valid(term)||FTFacets.status.test(term)||FTFacets.broad.test(term)||(!(flags&tag)&&(fragment(term)||FTFacets.broken(term))))return;
      const key=identity(term),old=result.get(key);
      if(!old&&result.size>=40)return;
      if(old){
        if(flags&strong)old.word=term;
        old.flags|=old.flags>>3?flags&7:flags;
        return;
      }
      result.set(key,{key,word:term,flags});
    }
    const name=clean((m.title||"").slice(0,520));
    const abstract=clean((m.abstract||"").slice(0,2800));
    for(const raw of (m.tags||[]).slice(0,12)){
      const word=clean(splitTag(raw));
      if(word.split(" ").length<=3&&word.length>=3)take(word,tag|evidence(FTFacets.role(raw)));
    }
    for(const part of FTFacets.collect(m,valid)){
      if(!weakSingle.test(part.word)&&(part.field==="title"||part.score>=74))
        take(part.word,(part.field==="title"?title:0)|evidence(part.signal||part.role));
    }
    function symbols(s,flags){
      let n=0;
      for(const matched of s.matchAll(/[A-Za-z][A-Za-z0-9]*(?:[-.][A-Za-z0-9]+)*/g)){
        const word=matched[0];
        if(word.length<2||word.length>22)continue;
        const acronym=/^[A-Z]{2,10}(?:s|[0-9]+)?$/.test(word);
        const mixed=/[A-Z].*[A-Z]/.test(word)&&(/[a-z0-9-]/.test(word))&&!/^[A-Z][a-z]+-[A-Z][a-z]+$/.test(word);
        const formula=/^[A-Z][a-z]?\d+(?:[A-Z][a-z]?\d*)*$/.test(word);
        if(!(acronym||mixed||formula)||/^(?:ID|VS|US|UK|EU|II|III|IV|VI|H2O|CO2|NO|N2|O2|NA|FIG|SI|S\d+|[A-Z]\d{3,})$/.test(word))continue;
        const left=s.slice(Math.max(0,matched.index-40),matched.index);
        take(word,flags|strong|evidence(FTFacets.context(left)));if(++n>=10)break;
      }
    }
    if(!/^[^a-z]*[A-Z]{2}\s+[A-Z]{2}[^a-z]*$/.test(name))symbols(name,title);
    symbols(abstract,0);
    // Discover compact Chinese terms on word boundaries, not arbitrary
    // substrings. The fallback still recognizes complete phrases offline.
    for(const [run] of name.matchAll(/[\p{Script=Han}]{2,}/gu)){
      for(const piece of run.split(/及其|基于|通过|一种|关于|面向|应用于|研究|分析|方法|进展|综述|[的和与在对及中]/u)){
        if(piece.length<2)continue;
        if(piece.length<=10)take(piece,title);
        if(piece.length<4||result.size>=40)continue;
        if(segmenter===undefined)segmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter("zh",{granularity:"word"}):null;
        if(!segmenter)continue;
        let last=[];
        for(const {segment} of segmenter.segment(piece)){
          if(generic.test(segment)){last=[];continue;}
          if(segment.length>=2)take(segment,title);
          last.push(segment);if(last.length>3)last.shift();
          for(let n=2;n<=last.length;n++){
            const term=last.slice(-n).join("");
            if(term.length>=3&&term.length<=10)take(term,title);
          }
        }
      }
    }
    let prev="";
    for(const [token] of name.matchAll(/[\p{Script=Latin}][\p{Script=Latin}0-9-]*|[^\s]/gu)){
      if(token.length<3||token.length>24||common.has(token.toLowerCase())||!/^[\p{Script=Latin}][\p{Script=Latin}0-9-]*[\p{L}\d]$/u.test(token)){
        prev="";continue;
      }
      if(/[A-Z].*[A-Z]|[0-9]/.test(token)||!valid(token)){prev="";continue;}
      if(prev&&prev.length+token.length>=9)take(prev+" "+token,title);
      if((token.length>=8||token.includes("-"))&&!weakSingle.test(token))take(token,title);
      prev=token;
    }
    return result;
  }
  function score(e){
    if(e.n<2)return 0;
    const multi=/[ -]/.test(e.word)||/\p{Script=Han}/u.test(e.word);
    if(e.tags<2&&!(e.symbols>=2&&(e.titles>=1||e.symbols>=3))&&
        !(e.n>=2&&e.titles>=1&&majority(e))&&
        !(e.titles>=(multi?3:4))&&!(e.tags&&e.titles>=2))return 0;
    return (e.tags>=2?50:0)+(e.symbols>=2?42:0)+(multi?8:0)+
      (majority(e)?12:0)+Math.min(34,e.n*3)+Math.min(8,e.titles)+Math.min(e.word.length,28)/16;
  }
  const order=(a,b)=>b.weight-a.weight||b.n-a.n||(a.key<b.key?-1:1);
  function createIndex(){
    const docs=new Map(),all=new Map(),ready=new Set();
    function adjust(e,f,delta){
      e.n+=delta;
      if(f&title)e.titles+=delta;
      if(f&strong)e.symbols+=delta;
      if(f&tag)e.tags+=delta;
      const kind=kinds[f>>3];
      if(kind){
        if(!e.roles)e.roles=new Map();
        e.roles.set(kind,(e.roles.get(kind)||0)+delta);
      }
      if(!e.n)all.delete(e.key);
      e.weight=score(e);
      if(e.weight)ready.add(e);else ready.delete(e);
    }
    function update(id,m){
      const prior=docs.get(id);
      if(prior)for(let j=0;j<prior.length;j+=2)adjust(prior[j],prior[j+1],-1);
      if(!m){docs.delete(id);return;}
      const votes=[];
      for(const {key,word,flags} of extract(m).values()){
        let e=all.get(key);
        if(!e){e={key,word,n:0,titles:0,symbols:0,tags:0};all.set(key,e);}
        if((flags&strong)&&!e.symbols)e.word=word;
        adjust(e,flags,1);votes.push(e,flags);
      }
      docs.set(id,votes);
    }
    // A generator allows very large dictionaries to yield between blocks.
    function* rank(exclude){
      const max=capacity(docs.size);
      let pool=[],i=0;
      for(const e of ready){
        if(!covered(e,exclude))pool.push(e);
        if(pool.length>=max*4)pool=pool.sort(order).slice(0,max*2);
        if(++i%64===0)yield;
      }
      const out=[],lengths=new Map();
      for(const e of pool.sort(order)){
        if(out.length>=max)break;
        if(!lengths.has(e.n))lengths.set(e.n,new Set());
        const fragments=lengths.get(e.n);
        if(e.symbols>=2||e.tags>=2||!fragments.has(e.key)){
          const role=majority(e)||FTFacets.role(e.word)||
            (e.titles>=3&&!e.symbols&&/[ \p{Script=Han}]/u.test(e.word)?"theme":"");
          const standard=FTFacets.abbreviation(e.word);
          out.push({key:e.key,word:standard||e.word,n:e.n,exact:!standard&&e.symbols>=2,...(role?{role}:{})});
          const parts=e.word.split(/[ -]/);
          for(let j=0;j<parts.length;j++)for(let k=j+1;k<=parts.length;k++)
            fragments.add(identity(parts.slice(j,k).join(" ")));
        }
        if(++i%24===0)yield;
      }
      // Prefer two independently established concepts over a long phrase
      // when their roles differ. Do not split a formula or a user label.
      const byKey=new Map(out.map(e=>[e.key,e]));
      const compact=[];
      for(const term of out){
        let split=false;
        if(!term.exact&&!all.get(term.key).tags){
          const parts=term.word.split(" ");
          for(let j=1;j<parts.length;j++){
            const left=byKey.get(identity(parts.slice(0,j).join(" ")));
            const right=byKey.get(identity(parts.slice(j).join(" ")));
            if(left&&right&&Math.min(left.n,right.n)>term.n&&
               ["subject","structure","theme"].includes(left.role)&&["topic","metric"].includes(right.role)){
              split=true;break;
            }
          }
        }
        if(!split)compact.push(term);
        if(++i%32===0)yield;
      }
      return compact;
    }
    return {update,rank,size:()=>docs.size};
  }
  function validate(data){
    if(!Array.isArray(data))return [];
    const seen=new Set(),safe=[];
    for(const o of data.slice(0,limit)){
      if(typeof o?.word!=="string"||!valid(o.word)||FTFacets.status.test(o.word)||FTFacets.broad.test(o.word)||!Number.isSafeInteger(o.n)||o.n<2)continue;
      const key=identity(o.word);if(seen.has(key))continue;
      const role=kinds.includes(o.role)?o.role:"";
      const standard=FTFacets.abbreviation(o.word);
      seen.add(key);safe.push({key,word:standard||o.word,n:o.n,exact:!standard&&!!o.exact,...(role?{role}:{})});
    }
    return safe;
  }
  function matcher(terms,resolve=tag=>tag){
    // Literal prefix index. No per-term regular expressions on scroll.
    const root=new Map();
    for(const term of terms)for(const spelling of spellings(term)){
      let node=root;
      for(const c of FT.canon(spelling)){
        if(!node.has(c))node.set(c,new Map());
        node=node.get(c);
      }
      node.hit=term;
    }
    function find(meta,blocked){
      const found=new Map(),used=new Set(meta.tags.map(tag=>identity(resolve(tag))));
      function scan(input,field){
        const original=clean(input).replace(/[_\s-]+/g," ");
        const text=original.toLowerCase();
        for(let i=0;i<text.length;i++){
          if(!root.has(text[i])||i&&/[a-z0-9]/.test(text[i-1])&&/[a-z0-9]/.test(text[i]))continue;
          let node=root,best,end;
          for(let j=i;j<text.length&&(node=node.get(text[j]));j++){
            const h=node.hit;if(!h)continue;
            if(/[a-z0-9]/.test(text[j])&&/[a-z0-9]/.test(text[j+1]||""))continue;
            if(h.exact&&original.slice(i,j+1)!==clean(h.word).replace(/[_\s-]+/g," "))continue;
            best=h;end=j;
          }
          if(!best)continue;
          const word=original.slice(i,end+1),name=best.target||best.word;
          if(!used.has(best.key)&&!found.has(best.key)&&!blocked(name))found.set(best.key,{
            tag:name,word,field,topic:FT.isTopic(name),picked:true,learned:true,merged:!!best.target,support:best.n,role:best.role});
          i=end;
          if(found.size>=perPaper)break;
        }
      }
      if(root.size){
        scan((meta.title||"").slice(0,1200),"title");
        if(found.size<perPaper)scan((meta.abstract||"").slice(0,4200),"abstract");
      }
      return [...found.values()].slice(0,perPaper);
    }
    return find;
  }
  return {limit,perPaper,capacity,identity,valid,reserved,covered,extract,createIndex,matcher,validate};
})();
