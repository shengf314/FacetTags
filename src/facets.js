// SPDX-License-Identifier: MPL-2.0
// Offline tag roles. Never change a tag's spelling to encode its role or color.
const FTFacets=(()=>{
  const roles={
    theme:["文库主题","Recurring theme"],subject:["研究对象","Subject"],method:["方法与表征","Method"],metric:["指标","Measure"],
    structure:["结构与组成","Structure"],topic:["问题与现象","Phenomenon"],
    context:["条件与场景","Context"],keyword:["关键词","Keyword"],status:["个人标记","Personal marker"]
  };
  const title=(role,t)=>roles[role]?t(...roles[role]):"";
  const byPrefix=new Map();
  for(const [type,groups] of Object.entries({
    subject:"主题 对象 体系 材料 subject material population",
    structure:"结构 元素 组成 structure element",
    method:"方法 表征 策略 技术 method strategy technique",
    metric:"指标 性能 metric indicator measure",topic:"问题 现象 研究问题 question topic phenomenon",
    context:"条件 场景 类型 地区 condition type context region"
  }))for(const group of groups.split(" "))byPrefix.set(group,type);
  const status=/^(?:\/\S+|done|todo|unread|read|reading|important|精读|待读|已读|未读|收藏|待办|已完成|重要|阅读中)$/i;
  // Only join separated subscripts when two or more element/number pairs
  // are present. Year ranges, section numbers and lone variables stay intact.
  function compact(text){
    return text.replace(/(?<![A-Za-z0-9])(?:[A-Z][a-z]?(?:[A-Z][a-z]?)? ?\d+(?:\.\d+)? *)(?:[A-Z][a-z]?(?:[A-Z][a-z]?)? ?\d+(?:\.\d+)? *){1,9}(?![a-z0-9])/g,
      (s,pos,input)=>/[a-zA-Z] \d/.test(s)&&!/^\([A-Z][a-z]?[A-Z] ?\d/.test(input.slice(pos+s.length))?
        s.trim().replace(/ /g,"")+(s.endsWith(" ")?" ":""):s);
  }
  const broad=/^(?:batteries|energy|materials|chemistry|physics|science|research|article|paper|文献|研究|电池|能源|材料)$/i;
  const formula=/^(?=[A-Z])(?=.*\d)(?=.*(?:[a-z]|\d[A-Z]))(?:[A-Z][a-z]?(?:\d+(?:\.\d+)?)?){2,12}$/;
  const heads=[
    ["metric",/(?:\b(?:accurac(?:y|ies)|sensitivit(?:y|ies)|specificity|efficiency|errors?|variance|pressure|temperatures?|conductivit(?:y|ies)|stability|resistance|resistivity|productivity|density|concentration|capacity|mortality|prevalence|incidence|abundance|diversity|richness|ratios?|scores?|levels?|rates?|yields?|growth|performance|strength|intensity|frequency|wages?|income|rainfall|mass|index|speed|distance|mobility|permeability|precision|survival|latency|biodiversity|conductance|uncertainty|risk|flux|insolation|inefficiency|emissions?|uptake)|率|指数|误差|风险|温度|效率|电压|电流|电阻|寿命|稳定性|血压|浓度|产量|强度|精度|多样性|工资|收入|压力|密度|丰度|比值)$/i],
    ["method",/(?:\b(?:regression|dating|prediction|classification|clustering|screening|processing|monitoring|analysis|\w+(?:metry|scopy|graphy)|imaging|simulation|models?|algorithms?|assays?|trials?|surveys?|interviews?|estimation|meta-analysis|microscopy|spectroscopy|sequencing|tomography|diffraction|mapping|analysis|inference|learning|sampling|synthesis|sensing|optimization|randomi[sz]ation|doping|biofeedback|spectrometry|treatment|evaluation|design|translation|forecasting|PCR|NMR|MRI|XRD|XPS|SEM|TEM|DFT|Raman)|测序|成像|衍射|访谈|回归|模型|算法|试验|问卷|模拟|分析|合成|掺杂|光谱|遥感|优化|学习|翻译|检测|法)$/i],
    ["structure",/(?:\b(?:interfaces?|interphases?|boundar(?:y|ies)|phases?|architectures?|structures?|microstructures?|lattices?|defects?|layers?|membranes?|networks?|morphology|polymorphs?|frameworks?|NASICON|LLZO|LGPS)|界面|物相|相界|晶界|结构|晶格|缺陷|薄膜|孔隙|微观形貌|组分)$/i],
    ["topic",/(?:\b(?:mechanisms?|bias|accretion|inspiral|bleaching|disorders?|inertia|deforestation|burnout|rehabilitation|intervention|mitigation|adaptation|transitions?|changes?|suppression|degradation|corrosion|evolution|dynamics|loss|inequality|transport|stress|exposure|migration|diffusion|warming|fatigue|fracture|inflammation|infection|failure|mergers?|disparities|drought|discrimination)|相变|衰减|迁移|扩散|机制|演变|退化|失效|变化|传输|胁迫|污染|感染|炎症|差异|损失|效应)$/i],
    ["context",/(?:\b(?:cohorts?|cross-sectional|longitudinal|operando|in situ|ex situ|in vivo|in vitro|room temperature|postoperative|randomi[sz]ed|field experiment)|队列|原位|室温|体外|体内|对照组|随机对照|横断面|随访)$/i],
    ["subject",/(?:\b(?:electrolytes?|batter(?:y|ies)|cathodes?|anodes?|polymers?|patients?|children|students?|adults?|adolescents?|population|teachers?|species|forests?|ecosystems?|grasslands?|cells?|proteins?|soil|viruses|islands?|planets?|waveforms?|images?|tissues?|species|minerals?|organisms?|microbiomes?|microbes?|genes?|compounds?|tumou?rs?|pathogens?|sensors?|crops?|plants?|films?|enzymes?|ecosystems?|regions?|galaxies|holes?|waves?|stars?|workers?|markets?|employment|communities|countries|firms|satellites?)|患者|人群|青少年|儿童|学生|老年人|城市|森林|草地|流域|生态系统|土壤|物种|细胞|蛋白|肿瘤|高血压|糖尿病|电解质|电池|正极|负极|企业|市场|就业|语料库|黑洞)$/i]
  ];
  function role(word){
    if(status.test(word))return "status";
    if(FT.safeTag(word)){
      const [facet,leaf]=word.split("/");
      return byPrefix.get(facet.toLowerCase())||role(leaf);
    }
    if(formula.test(word))return "structure";
    const s=String(word).replace(/[-‐‑]/g," ");
    if(/^(?:room temperature|室温|in situ|ex situ)$/i.test(s))return "context";
    if(/^(?:satellites?|satellite images?|field observations?|laboratory|inpatient|outpatient|remote areas?|tropical|coastal|marine|rural|global|regional|local|ambient|postoperative)$/i.test(s))return "context";
    if(/(?:hypertension|高血压)$/i.test(s))return "subject";
    for(const [k,re] of heads)if(re.test(s))return k;
    return "";
  }
  // Learn how a term is used in this collection from explicit labels and nearby
  // phrases. Never interpret an arbitrary user prefix as a built-in category.
  function context(left){
    if(/(?:\b(?:using|via|employing|measured (?:with|by)|analyzed by|based on)|采用|利用|通过|基于|借助)\s*(?:an? |the )?$/i.test(left))return "method";
    if(/(?:\b(?:measurement of|measuring|quantified|measured|levels? of|increase in)|测量|测定|量化|指标为)\s*(?:the )?$/i.test(left))return "metric";
    if(/(?:\b(?:responses? of|changes? in|drivers? of|causes? of|controls? on)|对抗|抑制|导致)\s*(?:the )?$/i.test(left))return "topic";
    if(/(?:\b(?:among|patients with|population of|samples? of)|针对|人群为|研究对象为)\s*$/i.test(left))return "subject";
    return "";
  }
  // Keep established compounds intact, including cases where an English noun
  // group spans three words. These are seeds, not a required domain pack.
  const groups=[
    ["metric","ionic conductivity|ion conductivity|electronic conductivity|interfacial resistance|dendrite resistance|ionic transport number|current density|activation energy|critical current density|blood pressure|heart rate|body mass index|life expectancy|species richness|surface temperature|minimum wage|minimum wages|carbon emissions|离子电导率|电子电导率|界面电阻|离子迁移数|电流密度|活化能|血压|心率|最低工资|生物多样性|物种丰富度|地表温度"],
    ["structure","grain boundary|grain boundaries|crystal structure|artificial interphase|interfacial layer|microstructure|NASICON|LLZO|LAGP|LATP|LGPS|晶界|晶体结构|人工界面|微观结构"],
    ["context","room temperature|high pressure|ambient atmosphere|in vivo|in vitro|室温|高压条件|体内|体外"],
    ["method","co doping|ball milling|solid state synthesis|surface modification|remote sensing|neural machine translation|machine translation|mass spectrometry|randomized trial|randomised trial|difference in differences|共掺杂|球磨|固相合成|表面改性|遥感|机器翻译|质谱|随机试验|双重差分"],
    ["topic","dendrite suppression|ion transport|phase transition|phase transformation|climate change|habitat loss|air pollution|枝晶抑制|离子传输|相变|气候变化|栖息地丧失|空气污染"],
    ["subject","solid state electrolyte|solid state electrolytes|solid electrolyte|solid electrolytes|polymer electrolyte|polymer electrolytes|sodium metal batteries|lithium metal batteries|all solid state batteries|heart failure|type 2 diabetes|black hole|black holes|gravitational waves|gravitational wave|urban heat island|labor market|food security|固态电解质|固体电解质|聚合物电解质|钠金属电池|锂金属电池|全固态电池|糖尿病|心力衰竭|黑洞|引力波|城市热岛|劳动力市场"]
  ];
  const phrases=new Map();
  // These conventional abbreviations are case-insensitive. Preserve the
  // exact spelling of other symbols, chemical formulas and saved tags.
  const abbreviation=word=>/^(?:NASICON|LLZO|LAGP|LATP|LGPS)$/i.test(word)?word.toUpperCase():"";
  for(const [type,list] of groups)for(const part of list.split("|"))phrases.set(part.toLowerCase(),type);
  const keys=[...phrases.keys()].sort((a,b)=>b.length-a.length);
  const explicit=new RegExp("(?<![a-z0-9])(?:"+keys.filter(k=>/^[a-z]/.test(k)).join("|")+")(?![a-z0-9])|"+keys.filter(k=>!/^[a-z]/.test(k)).join("|"),"gi");
  const normalize=s=>compact(String(s||"").normalize("NFKC").replace(/<[^>]{1,140}>/g,"")
    .replace(/[\u2010-\u2015\u2212]/g,"-").replace(/\s+/g," ").trim());
  const stop=/^(?:a|an|the|and|or|of|for|in|to|with|at|on|from|among|across|by|using|used|use|via|as|through|between|into|is|are|was|that|this|it|under|has|can|two|new|novel|other|high|low|more|better|best|during|based|approach|design|results?|effects?|role|impact|insights?|towards?|induced|assisted|enhanced|intensive|standard|properties|case|studies|study|methods?|analysis|data|system|building|pristine|stable|highly|large|small|strong|robust|advanced|effective|efficient|performance|characteristics|different|review|potential|strategies|including|increased|without|where|which|due|understanding|recent|current|first|evidence|newly|multiple|enable[sd]?|report|importance|influence|many|development|outstanding|improving|improved|improvement|investigation|evaluation|assessment|designing|tailoring|controlling|achieving|observed|study|different|comprehensive|overview|toward|designs|findings|applications?|general|novel|approaches|throughout|modeling|effects|introduction|description|change|changes|print|abstract|background|supplementary|keywords?|conclusions?|paper|research|reviews?|article|editorial|about|within|some|not|does|such|than|but|may|all|their|also|relation|per|each|after|our|these|been|how|why|when|new|we|its|they|who|out|then|what)$/i;
  const incomplete=/(?:\b(?:solid|solid state|all solid state|binary|black|white|systolic|diastolic|urban|economic|control|comparative|highly|more|very|chemically|social|based|than|human|large|high|new|low|many|important|using|strong|state of|simple|several|multiple|different|significant|and|for|are|can|via|the|of)|(?:al|ic|ive|ary|ous|able|ible|ful|less|ly|ized|ised|ated|ing the))$/i;
  function broken(word){
    if(/^(?:summary|section|figure|table|appendix|supplement|chapter|abstract|keyword|author)s?\d*$/i.test(word))return true;
    if(/[A-Z].*[A-Z]/.test(word)&&!word.includes(" ")&&/\d/.test(word))return false;
    const s=word.replace(/-/g," ");
    if(/^(?:hole|holes|solid state|all solid state|PO|Li|Na|Sn|Mg|Sc|fig|doi|etc|pdf|e\.g\.|authors?|introduction|results?|studies|discussion|issues?|conclusions?)$/i.test(s))return true;
    if(!s.includes(" "))return /(?:tional|tive|sive|ical|able|ary|cial|ous|ual|ized|ised|atory)$/i.test(s)&&!role(s)&&!/[A-Z]{2}/.test(s)||/^(?:hours?|days?|months?|minutes?|years?|times?|continuous|intensive|comparisons?|systolic|diastolic|versus|summary\d*|randomi[sz]ed|supplemental|per|urban|control|possible|related|protects?|testing|experimental|containing|influences?|influenced|controlling|revisited)$/i.test(s);
    if(/(?:\b(?:in|or|e|an|by|to|with|using|a|on|the|as|of|for|and|we|this|is|are|from|used|was|which|our|has|can|may|than|that|some|into|these|thus|their|toward|how|based|present|new|known)\b)/i.test(s))return true;
    if(/(?:milling|doping|learning|sensing|imaging|sequencing|modeling|scattering|mining|mapping|screening|scaling|cooling|processing|manufacturing|forecasting|binding|computing|reasoning|monitoring|printing|tracking|sintering|conductivity|stability|analysis|load|data|pressure|metal|medical|chemical|signal|optical|clinical|electrical|social|information|processing)$/i.test(s)&&!/(?:medical|chemical|optical|clinical|electrical|social)$/i.test(s))return false;
    if(/(?:\b(?:version|record|solar|intelligent|protects|proposed|statistical|control|methodological|annual|related|subsurface|base|general|standard|random|historical|standard|different|specific))$/i.test(s)&&!role(s))return true;
    if(/^(?:hole merger|neural machine$|solid electrolyte design|state electrolyte|grain boundary tailor\w*)/i.test(s))return true;
    if(role(s))return false;
    return incomplete.test(s)||/^(?:systolic blood|surface urban|urban heat)$/i.test(s);
  }
  function collect(m,valid){
    const out=new Map();
    const name=normalize((m.title||"").slice(0,520));
    const abstract=normalize((m.abstract||"").slice(0,2200));
    const body=FT.canon(abstract);
    function take(word,field,type,weight,index,signal=""){
      if(!word||!valid(word)||out.size>=42)return;
      if(broken(word))return;
      const key=FTAdaptive.identity(word);
      const before=out.get(key);
      const score=weight+(field==="title"?46:0)+(body&&field==="title"&&body.includes(FT.canon(word))?7:0);
      if(before&&before.score>=score)return;
      out.set(key,{key,word,field,role:type||"keyword",score,index,signal});
    }
    function scan(text,field){
      if(!text)return;
      const start=field==="title",flat=text.replace(/[-_]/g," ");
      for(const m of flat.matchAll(explicit)){
        const raw=text.slice(m.index,m.index+m[0].length);
        const word=abbreviation(raw)||raw;
        const type=phrases.get(m[0].toLowerCase());
        take(word,field,type,78,m.index);
      }
      // Preserve complete formulas (including subscripts), not their element fragments.
      for(const m of text.matchAll(/(?<![A-Za-z0-9.])[A-Z][a-z]?(?:\d+(?:\.\d+)?)?(?:[A-Z][a-z]?(?:\d+(?:\.\d+)?)?){1,11}(?![A-Za-z0-9])/g)){
        if(formula.test(m[0])&&!/^\s*\([A-Z][a-z]?[A-Z] ?\d/.test(text.slice(m.index+m[0].length))&&!/^(?:H2O|CO2|NO2|SO2)$/.test(m[0]))take(m[0],field,"structure",75,m.index);
      }
      // Identify abbreviations from explicit expansions, with a boundary on both sides.
      for(const m of text.matchAll(/[（(]([A-Z][A-Za-z0-9-]{2,12})[）)]/g)){
        if(!/[A-Z].*[A-Z]/.test(m[1])||/^(?:FIG|III|IV|NCT\d+)$/.test(m[1]))continue;
        const left=text.slice(Math.max(0,m.index-54),m.index).trim();
        if(!/[\p{Ll}\p{Script=Han}]$/u.test(left))continue;
        take(m[1],field,role(left)||"subject",61,m.index+1);
      }
      if(!start)return;
      // A title acronym is a useful cue on the very first import. Keep the
      // spelling but leave uncertain roles neutral until the library votes.
      if(!/^[^a-z]*[A-Z]{2}\s+[A-Z]{2}[^a-z]*$/.test(text)){
        for(const m of text.matchAll(/(?<![A-Za-z0-9])(?:[A-Z]{3,9}s?|[A-Z]{2,5}\d{2,7})(?![A-Za-z0-9])/g)){
          const word=m[0];
          if(/^(?:THE|AND|FOR|NOT|USE|VIA|ARE|WITH|NEW|FROM|III|VII|VIII|XII|DNAse|FIG|PDF|DOI|NCT\d+)$/i.test(word))continue;
          const hint=context(text.slice(Math.max(0,m.index-40),m.index));
          take(word,field,role(word)||hint,hint?60:38,m.index,hint);
        }
      }
      // Bound each chunk to the final three words of a noun group. Prefer
      // evidence repeated in the abstract or introduced by an explicit cue.
      const run=[];
      function emit(){
        if(!run.length)return;
        const first=run[0],last=run[run.length-1];
        const group=run.map(t=>t.word).join(" ");
        const hint=context(text.slice(Math.max(0,first.index-40),first.index));
        const type=role(group)||hint;
        const repeated=body&&body.includes(FT.canon(group));
        if(group.length>=4&&group.length<=34&&!broken(group)&&
           !/^(?:based|using|compared|proposed|studying|investigating|related|enhancing|improving|exploring|estimating|predicting|among)\b/i.test(group)){
          if(run.length>1||type||repeated){
            const quality=(type?49:30)+(hint?7:0)+(repeated?11:0)+(run.length>1?5:0);
            take(group,field,type,quality,first.index,hint);
          }
        }
        if(run.length>1){
          for(const t of run){
            const kind=role(t.word);
            if(kind&&!/^(?:electrolytes?|batteries|materials?|patients?|data|control|studies|measurements?|translations?|models?|systems?|techniques?|electrodes?)$/i.test(t.word))
              take(t.word,field,kind,39,t.index);
          }
        }
        if(run.length===3){
          const tail=run[1].word+" "+last.word;
          if(!broken(tail)&&(role(tail)||body.includes(FT.canon(tail))))
            take(tail,field,role(tail),45,run[1].index);
        }
        run.length=0;
      }
      for(const match of text.matchAll(/[A-Za-zÀ-ž][A-Za-zÀ-ž0-9]*(?:-[A-Za-zÀ-ž0-9]+)*|[^\s]/gu)){
        const word=match[0];
        if(word.length<3||word.length>26||stop.test(word)||(!valid(word)&&!role(word))||/\d/.test(word)||
          /^(?:[A-Z]{2,10}s?|[A-Z][a-z]?[A-Z].*)$/.test(word)||/(?:-based|-assisted|-driven|-free|-induced|-accelerated|-enhanced|-specific|edly|ingly)$/i.test(word)){
          emit();continue;
        }
        if(/^(?:versus|comparisons?|influences?|protects?|during|influenced|derived|promoted|global|revisited|containing|modulates|simultaneously|combination|experimental|clinical|effects?)$/i.test(word)){
          emit();continue;
        }
        run.push({word,index:match.index});
        if(run.length>3)run.shift();
      }
      emit();
      for(const m of text.matchAll(/[\p{Script=Han}]{2,}/gu)){
        let pos=0;
        for(const piece of m[0].split(/及其|基于|应用于|一种|关于|面向|研究|分析表明|影响|探讨|特征|进展|综述|通过|采用|借助|利用|评价|关系|[的和与在对及中]/u)){
          if(!piece)continue;
          const ix=m[0].indexOf(piece,pos);pos=ix+piece.length;
          const at=m.index+ix,hint=context(text.slice(Math.max(0,at-10),at)),type=role(piece)||hint;
          if(piece.length>=2&&piece.length<=10&&(type||piece.length>=3))
            take(piece,field,type,type?57:34,at,hint);
        }
      }
    }
    scan(name,"title");scan(abstract,"abstract");
    // Do not admit abstract fragments. A repeated method cue, or a name that
    // is actually defined in parentheses, is stronger than a random capital word.
    return [...out.values()].sort((a,b)=>b.score-a.score||a.index-b.index);
  }
  // A short one-off cue is display-only. Give a recurring term precedence
  // over its literal occurrence; retain its support and filter identity.
  function supplement(meta,hits,parts,skip){
    const id=FTAdaptive.identity;
    const seen=new Set(meta.tags.map(id));
    // Collapse nested phrases and spelling variants for display only. Native
    // tags, personal merges and vocabulary rules are never edited or removed.
    const keyOf=word=>id(word).replace(/^ionicconductivity$/,"ionconductivity")
      .replace(/^solidstateelectrolyte$/,"solidelectrolyte");
    const literal=meta.tags.map(keyOf);
    const others=new Set(literal);
    for(let i=0;i<hits.length;){
      const h=hits[i];
      if(!h.learned||h.merged){i++;continue;}
      const text=keyOf(h.tag);
      if(others.has(text)||literal.some(s=>text.length>=4&&s.includes(text))||
         hits.some(k=>k!==h&&k.learned&&!k.merged&&k.field==="title"&&
           keyOf(k.tag).length>text.length&&text.length>=4&&keyOf(k.tag).includes(text))){
        hits.splice(i,1);continue;
      }
      others.add(text);i++;
    }
    for(const h of hits){
      seen.add(id(h.tag));seen.add(id(h.word));
      if(h.word)literal.push(keyOf(h.word));
    }
    let n=0;
    for(const p of parts){
      if(n>=6)break;
      if(seen.has(p.key))continue;
      if(skip(p)){literal.push(keyOf(p.word));continue;}
      if(p.score<80&&p.field==="title"||p.score<60&&p.field==="abstract")continue;
      const text=keyOf(p.word);
      if(literal.some(s=>s===text||Math.min(text.length,s.length)>=4&&(s.includes(text)||text.includes(s))))continue;
      if(p.role==="keyword"&&p.score<87&&hits.some(h=>h.picked))continue;
      seen.add(p.key);literal.push(text);n++;
      hits.push({tag:p.word,word:p.word,field:p.field,role:p.role,topic:false,picked:true,
        local:true,confidence:p.score,clue:true});
    }
  }
  // Category proposals are never sufficient authority to automatically file.
  function suggest(base,hits){
    if(base.name)return base;
    let best,score=0;
    for(const h of hits){
      if(!h.learned||h.field!=="title"||h.support<2||h.merged||!h.picked)continue;
      const kind=h.role||role(h.tag);
      if(kind==="context"||kind==="status"||broken(h.tag))continue;
      if(!kind&&h.tag.length<4&&!/^[A-Z]{3,}/.test(h.tag))continue;
      const value=(kind==="subject"?60:kind==="structure"?50:kind==="method"?42:kind==="theme"?36:kind==="metric"?28:30)
        +Math.min(20,h.support)+Math.min(h.tag.length,24)/3;
      if(value>score){score=value;best=h;}
    }
    if(!best)return base;
    const name=best.tag;
    return {...base,name,chosen:false,field:"title",suggested:name,
      options:[{name,word:best.word,field:"title",learned:true},...base.options]};
  }
  return {compact,abbreviation,broad,roles,title,status,role,context,collect,broken,formula,supplement,suggest};
})();
