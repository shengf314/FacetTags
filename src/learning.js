// SPDX-License-Identifier: MPL-2.0
// Work is scheduled only while a scan or a change is pending. No polling
// after completion, and no background calls to saveTx, PDF readers or models.
const FTLearning=(()=>{
  function create({ids,read,exclude,commit,window,blocked,report,relations,context,now=Date.now}){
    const index=FTAdaptive.createIndex(),dirty=new Set();
    let initial=null,cursor=0,ranking=null,changed=false,closed=false;
    let timer=null,idle=null,busy=false,quietUntil=0,observed=null,scanned=0;
    let partial=false,done=false,scheduledAt=0;
    const inputs=["pointerdown","mousedown","keydown","wheel","scroll"];
    const active=()=>{quietUntil=now()+700;};
    function watch(w){
      if(w===observed)return;
      if(observed&&!observed.closed)for(const k of inputs)observed.removeEventListener(k,active,true);
      observed=w;
      if(observed)for(const k of inputs)observed.addEventListener(k,active,{capture:true,passive:true});
    }
    function hold(){
      const w=window();
      if(!w||w.closed)return 900;
      watch(w);
      if(quietUntil>now())return quietUntil-now();
      if(blocked(w))return 750;
      return 0;
    }
    function later(wait){
      if(closed||timer!==null||idle||busy)return;
      // Listen during the debounce delay, too, so a recent click or scroll
      // can postpone the very first slice.
      const current=window();
      if(current&&!current.closed)watch(current);
      timer=setTimeout(()=>{
        timer=null;
        if(closed)return;
        const delay=hold();
        if(delay)return later(delay);
        const w=window();
        if(typeof w.requestIdleCallback==="function"){
          const ticket={w};idle=ticket;
          ticket.id=w.requestIdleCallback(deadline=>{
            if(closed||idle!==ticket)return;
            idle=null;run(deadline);
          },{timeout:650});
        }else run();
      },Math.max(15,wait));
    }
    function* finish(){
      const list=yield* index.rank(exclude());
      let suggestions=[];
      if(relations){
        try{suggestions=yield* relations.rank(list,context());}catch(err){report(err);}
      }
      return {list,suggestions};
    }
    async function run(deadline){
      if(closed||busy)return;
      const pause=hold();if(pause)return later(pause);
      busy=true;
      try{
        if(initial===null){
          const result=await ids();
          if(!Array.isArray(result))throw Error("FacetTags: invalid item IDs");
          initial=result;
          if(closed)return;
          changed=true;
          return;
        }
        const start=now();let steps=0;
        do{
          if(cursor<initial.length||dirty.size){
            const first=cursor<initial.length;
            const id=first?initial[cursor++]:dirty.values().next().value;
            dirty.delete(id);
            try{
              let m=read(id);
              if(m?.then){
                m=await m;
                if(closed)return;
                if(hold()){dirty.add(id);break;}
              }
              if(closed)return;
              index.update(id,m);
              relations?.update(id,m);
              scanned++;
            }catch(err){partial=true;report(err);}
            changed=true;ranking=null;
          }else if(changed){
            if(scheduledAt>now()||hold())break;
            if(!ranking)ranking=finish();
            const n=ranking.next();
            if(n.done){
              ranking=null;changed=false;done=true;
              initial=[];cursor=0;
              if(index.size()||!partial)commit(n.value.list,n.value.suggestions);
              break;
            }
          }else break;
          steps++;
        }while(steps<16&&now()-start<4&&quietUntil<=now()&&
          (!deadline||deadline.didTimeout||deadline.timeRemaining()>1));
      }catch(err){
        partial=true;report(err);
        if(initial===null){closed=true;watch(null);}
        else{ranking=null;changed=false;done=true;}
      }finally{
        busy=false;
        if(!closed&&(!done||changed||dirty.size||cursor<initial.length)){
          later(cursor<initial.length||dirty.size?32:Math.max(32,scheduledAt-now()));
        }else watch(null);
      }
    }
    function enqueue(batch){
      if(closed)return;
      for(const id of batch)if(Number.isInteger(id)&&id>0)dirty.add(id);
      ranking=null;changed=true;scheduledAt=now()+800;
      later(850);
    }
    function stop(){
      closed=true;watch(null);dirty.clear();
      if(timer!==null)clearTimeout(timer);
      if(idle&&!idle.w.closed)idle.w.cancelIdleCallback?.(idle.id);
      idle=null;
    }
    function status(){
      return {size:index.size(),scanned,pending:!closed&&(!done||changed||busy||dirty.size>0),partial};
    }
    later(2400);
    return {enqueue,stop,status};
  }
  return {create};
})();
