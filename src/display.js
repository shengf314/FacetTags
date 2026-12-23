// SPDX-License-Identifier: MPL-2.0
// Presentation preferences never change the native Zotero tag list or the matching rules.
const FTDisplay=(()=>{
  const palette=["#ffc4cd","#ffd8aa","#ffe897","#aeebca","#9ae5ed","#b6d5ff","#d2c1ff","#edc1f3"];
  const valid=c=>typeof c==="string"&&/^#[a-f0-9]{6}$/i.test(c);
  const clean=(v,fallback=4)=>Number.isInteger(v)&&v>=1&&v<=8?v:fallback;
  function ink(color){
    const [r,g,b]=color.slice(1).match(/../g).map(v=>{
      const n=parseInt(v,16)/255;
      return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
    });
    return .2126*r+.7152*g+.0722*b>.1791288?"#000000":"#ffffff";
  }
  function create({read,write,normalize,changed}){
    const array=key=>{
      try{const v=JSON.parse(read(key,"[]"));if(Array.isArray(v))return v;}catch{}
      return [];
    };
    const strings=key=>array(key).filter(s=>typeof s==="string"&&s);
    const keyOf=item=>"orderV1."+item.libraryID+"."+item.key;
    let colors=new Map(array("colorsV1").filter(p=>Array.isArray(p)&&typeof p[0]==="string"&&valid(p[1])));
    let pins=new Set(strings("pinsV1")),limit=clean(read("visibleTags",4)),epoch=0;
    const save=(key,values)=>write(key,JSON.stringify([...values]));
    const color=tag=>colors.get(normalize(tag));
    const pinned=tag=>pins.has(normalize(tag));
    function update(){epoch++;changed();}
    function colorize(tag,value){
      if(value!==null&&!valid(value))return false;
      const key=normalize(tag),next=new Map(colors);
      if(value===null)next.delete(key);else next.set(key,value.toLowerCase());
      save("colorsV1",next);colors=next;update();return true;
    }
    function pin(tag){
      const key=normalize(tag);
      const next=pins.has(key)?new Set(pins):new Set([key,...pins]);
      if(pins.has(key))next.delete(key);
      save("pinsV1",next);pins=next;update();
    }
    function paint(node,tag){
      const c=color(tag);
      if(c){
        node.style.backgroundColor=c;node.style.color=ink(c);
        node.dataset.ftColor=c;
      }else if(node.dataset.ftColor){
        node.style.removeProperty("background-color");node.style.removeProperty("color");delete node.dataset.ftColor;
      }
    }
    function setLimit(n){
      if(!clean(n,0)||n===limit)return;
      write("visibleTags",n);limit=n;update();
    }
    // Keep the full list for filters and editors. Slicing is strictly a rendering decision.
    function arrange(item,rows){
      if(rows.length<2)return rows.slice();
      const local=strings(keyOf(item));
      if(!local.length&&!pins.size)return rows.slice();
      const order=new Map();
      for(const tag of [...local,...pins])if(!order.has(tag))order.set(tag,order.size);
      const ranked=[],rest=[];
      for(const row of rows){
        const pos=order.get(normalize(row.tag));
        if(pos===undefined)rest.push(row);
        else (ranked[pos]??=[]).push(row);
      }
      return ranked.flat().concat(rest);
    }
    function move(item,rows,tag,to){
      if(!item?.key||!Number.isInteger(to)||to<0||to>=rows.length)return false;
      const keys=rows.map(r=>normalize(r.tag));
      const index=rows.findIndex(r=>r.tag===tag);
      if(index<0||index===to)return false;
      keys.splice(to,0,...keys.splice(index,1));
      save(keyOf(item),new Set(keys));update();return true;
    }
    function reset(item){
      save(keyOf(item),[]);update();
    }
    function rename(item,from,to){
      const key=keyOf(item),old=normalize(from),next=normalize(to);
      if(old===next)return;
      const order=strings(key);
      if(order.includes(old))save(key,new Set(order.map(s=>s===old?next:s)));
    }
    return {arrange,move,pin,pinned,paint,colorize,color,rename,reset,setLimit,
      hasOrder:item=>!!strings(keyOf(item)).length,get limit(){return limit;},get epoch(){return epoch;}};
  }
  const css=`
    .ftag-wrap .ftag-chip[data-ft-tag] { cursor:grab; }
    .ftag-wrap .ftag-chip[data-ft-moving] { opacity:.44; cursor:grabbing; }
    .ftag-wrap .ftag-chip[data-ft-drop="before"] { box-shadow:-3px 0 AccentColor; }
    .ftag-wrap .ftag-chip[data-ft-drop="after"] { box-shadow:3px 0 AccentColor; }
    .ftag-ghost { position:fixed; pointer-events:none; z-index:2147483646; font-size:13px;
      transform:translate(10px,9px); padding:3px 7px; max-width:15em; box-shadow:0 2px 7px #0003; }
    .ftag-chooser { position:fixed; display:flex; flex-direction:column; gap:5px;
      padding:10px; margin:0; box-sizing:border-box; width:248px; max-width:96vw; max-height:90vh;
      overflow:auto; color:CanvasText; background:Canvas; border-radius:9px; z-index:2147483647;
      border:1px solid color-mix(in srgb,CanvasText 20%,transparent); box-shadow:0 4px 20px #0003;
      font:menu; font-size:13px; }
    .ftag-chooser strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding:2px 5px; }
    .ftag-chooser button,.ftag-chooser input { appearance:none; font:inherit; margin:0; padding:4px 6px;
      color:inherit; min-width:0; border:1px solid transparent; border-radius:5px;
      background:transparent; text-align:start; box-sizing:border-box; }
    .ftag-chooser button { cursor:pointer; }
    .ftag-chooser button:hover { background:color-mix(in srgb,CanvasText 9%,transparent); }
    .ftag-chooser :is(button,input):focus-visible { outline:2px solid AccentColor; outline-offset:0; }
    .ftag-chooser .ftag-swatches,.ftag-chooser .ftag-hex { display:flex; gap:4px; }
    .ftag-chooser .ftag-swatches button { flex:1; height:24px; padding:0; border-color:#8884; text-align:center; }
    .ftag-chooser .ftag-swatches button:hover { outline:2px solid CanvasText; }
    .ftag-chooser .ftag-hex input { width:90px; flex:1; border-color:#8888; }
    .ftag-chooser .ftag-hex input[aria-invalid=true] { border-color:#d33244; }
    .ftag-chooser .ftag-hex button { background:color-mix(in srgb,CanvasText 8%,transparent); }
    .ftag-chooser .ftag-caption { padding:5px 4px 1px; border-top:1px solid #8885; opacity:.8; }
  `;
  function bind(w,{display,element,t,editor,listFor}){
    const d=w.document,selector=".ftag-wrap .ftag-chip[data-ft-tag]";
    let drag=null,menu=null,suppress=null,timeout=0;
    const root=d.body||d.documentElement;
    const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
    const on=(type,f)=>d.addEventListener(type,f,true);
    const off=(type,f)=>d.removeEventListener(type,f,true);
    function close(){
      if(!menu)return;
      menu.remove();menu=null;
      off("mousedown",outside);off("focusin",outside);off("scroll",outside);
      w.removeEventListener("resize",close);
    }
    function outside(e){if(menu&&!menu.contains(e.target))close();}
    function done(){
      if(!drag)return;
      drag.ghost?.remove();delete drag.chip.dataset.ftMoving;
      if(drag.target)delete drag.target.dataset.ftDrop;
      drag=null;w.removeEventListener("mousemove",move,true);w.removeEventListener("mouseup",finish,true);
    }
    function cancel(){done();close();}
    function validState(s){
      return s.chip.isConnected&&s.box.item===s.item&&s.box.editable!==false&&listFor(s.item)===s.list;
    }
    function start(chip,e,item){
      done();
      if(e.button!==0||!item||e.detail>1||e.ctrlKey||e.metaKey)return;
      const box=(chip.closest("info-box")||chip.closest("item-box"));
      drag={chip,box,item,list:listFor(item),x:e.clientX,y:e.clientY,tag:chip.dataset.ftTag};
      // Capture at the window before the document suppresses Zotero's native item selection.
      w.addEventListener("mousemove",move,true);w.addEventListener("mouseup",finish,true);
    }
    function move(e){
      const s=drag;if(!s)return;
      if(!s.ghost){
        if(Math.hypot(e.clientX-s.x,e.clientY-s.y)<6)return;
        if(!validState(s))return done();
        editor.cancelClick();
        const ghost=s.ghost=element(d,"span","ftag-ghost ftag-chip");
        ghost.dataset.tone=s.chip.dataset.tone;ghost.textContent=s.chip.textContent;
        ghost.setAttribute("aria-hidden","true");display.paint(ghost,s.tag);
        root.append(ghost);s.chip.dataset.ftMoving="";
      }
      stop(e);
      const hit=d.elementFromPoint(e.clientX,e.clientY);
      const target=hit?.closest?.(selector)||hit?.closest?.(".ftag-slot")?.querySelector(".ftag-chip");
      if(s.target)delete s.target.dataset.ftDrop;
      s.target=null;
      if(target&&target!==s.chip&&target.closest(".ftag-wrap")===s.chip.closest(".ftag-wrap")){
        s.target=target;
        const from=s.list.findIndex(r=>r.tag===s.tag);
        const to=s.list.findIndex(r=>r.tag===target.dataset.ftTag);
        target.dataset.ftDrop=to<from?"before":"after";
      }
      s.ghost.style.left=e.clientX+"px";s.ghost.style.top=e.clientY+"px";
    }
    function finish(e){
      const s=drag;
      if(!s?.ghost){done();return;}
      move(e);
      const to=s.list.findIndex(r=>r.tag===s.target?.dataset.ftTag);
      done();stop(e);
      // A native click may immediately follow a drag (including a cancelled drop).
      suppress=s.chip.closest(".ftag-wrap");w.clearTimeout(timeout);
      timeout=w.setTimeout(()=>{suppress=null;},180);
      if(validState(s)&&to>=0)display.move(s.item,s.list,s.tag,to);
    }
    function block(e){
      if(!suppress||!["click","dblclick"].includes(e.type)||!suppress.contains(e.target))return false;
      stop(e);return true;
    }
    function show(chip){
      cancel();editor.cancelClick();
      const box=(chip.closest("info-box")||chip.closest("item-box")),item=box?.item,tag=chip.dataset.ftTag;
      if(!item||box.editable===false)return;
      const state={chip,box,item,list:listFor(item)};
      const panel=menu=element(d,"div","ftag-chooser");
      panel.setAttribute("role","dialog");panel.setAttribute("aria-label",t("标签显示","Tag display"));
      const add=(p,name,cls,text)=>{
        const n=element(d,name,cls);n.textContent=text;p.append(n);return n;
      };
      const btn=(p,code,label,action)=>{
        const b=add(p,"button","ftag-"+code,label);b.type="button";
        b.addEventListener("click",e=>{
          stop(e);
          if(menu!==panel||!validState(state)){close();return;}
          if(action()!==false)close();
        });
        return b;
      };
      const title=add(panel,"strong","",chip.textContent);title.title=tag;
      const pinned=display.pinned(tag);
      btn(panel,"pin",pinned?t("取消全库优先","Unpin in My Library"):t("全库优先显示","Prioritize in My Library"),()=>display.pin(tag));
      if(state.list.length>1&&state.list[0]?.tag!==tag)
        btn(panel,"first",t("移到这篇的首位","Move to first on this paper"),()=>display.move(item,state.list,tag,0));
      if(display.hasOrder(item))btn(panel,"restore",t("恢复这篇的默认排序","Reset order on this paper"),()=>display.reset(item));
      add(panel,"span","ftag-caption",t("标签颜色 · 全库","Tag color · My Library"));
      const swatches=add(panel,"div","ftag-swatches","");
      const original=display.color(tag);
      const names=t(["玫红","橙色","黄色","绿色","青色","蓝色","紫色","粉色"],["Rose","Orange","Yellow","Green","Teal","Blue","Violet","Pink"]);
      palette.forEach((c,i)=>{
        const b=btn(swatches,"swatch",original===c?"✓":"",()=>display.colorize(tag,c));
        b.title=names[i]+" "+c;b.setAttribute("aria-label",b.title);
        b.setAttribute("aria-pressed",String(original===c));
        b.style.backgroundColor=c;b.style.color=ink(c);b.dataset.color=c;
      });
      const row=add(panel,"div","ftag-hex","");
      const input=add(row,"input","","");input.placeholder="#RRGGBB";input.maxLength=7;
      input.value=original||"";input.spellcheck=false;
      input.setAttribute("aria-label",t("自定义六位色号","Custom six-digit color"));
      const apply=btn(row,"apply",t("应用","Apply"),()=>{
        const value="#"+input.value.trim().replace(/^#/,"");
        if(!valid(value)){
          input.setAttribute("aria-invalid","true");input.placeholder="#1A7F60";
          input.value="";input.focus();return false;
        }
        return display.colorize(tag,value);
      });
      input.addEventListener("input",()=>input.removeAttribute("aria-invalid"));
      input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing){stop(e);apply.click();}});
      btn(row,"default",t("默认","Reset"),()=>display.colorize(tag,null));
      for(const type of ["click","dblclick","keydown","keypress","keyup","mousedown"])
        panel.addEventListener(type,e=>e.stopPropagation());
      root.append(panel);
      const rect=chip.getBoundingClientRect(),width=panel.offsetWidth,height=panel.offsetHeight;
      panel.style.left=Math.max(4,Math.min(w.innerWidth-width-6,rect.left))+"px";
      panel.style.top=Math.max(4,rect.bottom+height+6<w.innerHeight?rect.bottom+4:rect.top-height-4)+"px";
      on("mousedown",outside);on("focusin",outside);on("scroll",outside);
      w.addEventListener("resize",close);
      panel.querySelector("button").focus({preventScroll:true});
    }
    function context(e){
      const chip=e.target?.closest?.(selector);
      if(chip){stop(e);show(chip);}
    }
    function key(e){
      if(e.key==="Escape"&&(drag||menu)){
        stop(e);
        if(drag?.ghost)suppress=drag.chip.closest(".ftag-wrap");
        cancel();editor.cancelClick();return;
      }
      const chip=e.target?.closest?.(selector);if(!chip)return;
      if(e.key==="ContextMenu"||e.shiftKey&&e.key==="F10"){stop(e);show(chip);return;}
      if(!e.altKey||!["ArrowLeft","ArrowRight"].includes(e.key))return;
      stop(e);editor.cancelClick();
      const box=(chip.closest("info-box")||chip.closest("item-box")),item=box?.item;
      if(!item||box.editable===false)return;
      const tag=chip.dataset.ftTag,list=listFor(item),at=list.findIndex(r=>r.tag===tag);
      if(at>=0&&display.move(item,list,tag,at+(e.key==="ArrowLeft"?-1:1))){
        const next=[...box.querySelectorAll(selector)].find(c=>c.dataset.ftTag===tag);
        (next||box.querySelector(".ftag-more"))?.focus({preventScroll:true});
      }
    }
    function clearBlock(){suppress=null;}
    on("mousedown",clearBlock);on("contextmenu",context);on("keydown",key);w.addEventListener("blur",cancel);
    return {start,block,cancel,dispose(){
      cancel();w.clearTimeout(timeout);off("mousedown",clearBlock);off("contextmenu",context);off("keydown",key);w.removeEventListener("blur",cancel);
    }};
  }
  return {create,bind,css,ink,palette};
})();
