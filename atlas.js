const $=s=>document.querySelector(s);
const entries=JSON.parse($('#atlas-data').textContent);
const openMap=$('#open-map'),overview=$('#overview'),sheets=$('#sheets'),filter=$('#filter-notes');
const reader=$('main article'),social=$('#social-tools');
const index=entries.findIndex(n=>n.url===location.pathname);
const hasArticle=index>=0,current=Math.max(0,index);
let busy=false;
// Palette v1. Keep this order stable when adjusting the day/night swatches.
const palette=[
 ['#2c855a','#80db9f'],['#bc6324','#ffb673'],['#a24771','#f49eba'],['#087f88','#6bddd7'],
 ['#897123','#eed679'],['#196e9a','#74c6f5'],['#a74a45','#ff9388'],['#375fb1','#93b3ff'],
 ['#ae4c76','#ff92ca'],['#2a8281','#65d3bf'],['#8048ae','#cc9aff'],['#6e8530','#c4df73'],
 ['#5957a0','#aeadff'],['#b35131','#ff9572'],['#347897','#79ddfc'],['#607b27','#bbdb81']
];
const defaultTone=['#617b90','#99b4c7'];
function normalizeLabel(s){return s.trim().normalize('NFC')}
function regularTags(note){
 if(typeof note.topic!=='string'||!normalizeLabel(note.topic))throw Error('每篇笔记需要一个主题');
 const topic=normalizeLabel(note.topic);
 return [...new Set((note.tags||[]).map(normalizeLabel).filter(t=>t&&t!==topic))]
}
function toneKey(tag){
 if(!tag)return 'plain';
 let v=2166136261^109;
 for(const c of tag)v=Math.imul(v^c.codePointAt(0),16777619);
 v=Math.imul(v^(v>>>16),0x7feb352d);
 v=Math.imul(v^(v>>>15),0x846ca68b);
 return 'tag-'+((v^(v>>>16))&15)
}
function sharedEdges(tagLists){
 const buckets=new Map(),scores=tagLists.map(()=>new Map());
 tagLists.forEach((tags,i)=>{
  for(const t of tags){
   if(!buckets.has(t))buckets.set(t,[]);
   const bucket=buckets.get(t);
   for(const j of bucket){
    const n=(scores[i].get(j)||0)+1;
    scores[i].set(j,n);scores[j].set(i,n)
   }
   bucket.push(i)
  }
 });
 return scores.map((neighbors,i)=>[...neighbors].map(([j,n])=>[j,n/(tagLists[i].length+tagLists[j].length-n)])
   .sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(([j])=>j))
}

const swatches=document.createElement('style');
swatches.textContent=[...palette,defaultTone].map(([day,night],i)=>{
 const id=i===palette.length?'plain':'tag-'+i;
 return '[data-group="'+id+'"]{--tone:'+day+'}[data-theme=dark] [data-group="'+id+'"]{--tone:'+night+'}'
}).join('');
document.head.append(swatches);
const pageTags=entries.map(regularTags);
const shared=sharedEdges(pageTags);
const htmlText=text=>{const el=document.createElement('span');el.textContent=text;return el.innerHTML};

const urls=new Map(entries.map((n,i)=>[n.url,i]));
for(const a of document.querySelectorAll('#primary-tools a')){
 if(a.getAttribute('href')===location.pathname)a.setAttribute('aria-current','page')
}
for(const a of document.querySelectorAll('[data-tag]'))a.dataset.group=toneKey(a.dataset.tag);
const params=new URLSearchParams(location.search);
if($('#hero')){
 $('#about').append(social);
 if(params.has('about')){
  $('#hero h1').textContent='关于 Hexancer';
  $('#about-details').hidden=false;
  $('#post-list').hidden=true;
  $('#social-tools a').hidden=true;
  $('.zone .name').textContent='ABOUT';
  document.title='关于 · Hexancer'
 }
}
if(hasArticle){
 const tags=reader.querySelector('.meta'),byline=document.createElement('div');
 byline.className='note-byline';
 tags.after(byline);byline.append(tags,social);
 social.setAttribute('aria-label','联系和订阅');
 for(const link of tags.querySelectorAll('a'))link.dataset.group=toneKey(link.textContent.slice(1));
 for(const [id,i] of [['previous',current+1],['next',current-1]]){
  const button=$('#'+id);
  if(entries[i]){button.title+=' · '+entries[i].title;button.onclick=()=>location.assign(entries[i].url)}
 }
}
for(const item of document.querySelectorAll('li[data-url]')){
 item.dataset.group=toneKey(pageTags[urls.get(item.dataset.url)][0])
}
const field=$('#find');
if(field){
 const items=[...document.querySelectorAll('.journal [data-url]')];
 const tag=params.get('tag'),topic=params.get('topic');
 field.value=tag||topic||params.get('q')||'';
 let pending;
 async function filterPosts(exact=false){
  const query=field.value.trim().toLowerCase();
  let bodies={};
  if(query&&!exact){
   try{pending??=fetch('/search.json').then(r=>r.json());bodies=await pending}catch{pending=null}
  }
  if(query!==field.value.trim().toLowerCase())return;
  let count=0;
  for(const item of items){
   const p=entries[urls.get(item.dataset.url)];
   const match=exact&&tag?p.tags.includes(tag):exact&&topic?p.topic===topic:
    [p.title,p.topic,p.pos,p.excerpt,...p.tags,bodies[p.url]].join(' ').toLowerCase().includes(query);
   item.hidden=!match;if(match)count++
  }
  $('#count').textContent=count?'共 '+count+' 篇':'没有找到文章，试试其他关键词。'
 }
 field.oninput=()=>{filterPosts();history.replaceState(null,'',field.value?'/archive/?q='+encodeURIComponent(field.value):'/archive/')};
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)document.querySelector('.journal li:not([hidden]) a')?.click()};
 filterPosts(!!(tag||topic));
 if(!topic&&!tag&&(!matchMedia('(pointer:coarse)').matches||location.hash==='#find'))field.focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('dialog[open]')&&!e.target.matches('input,textarea')){
  e.preventDefault();if(field)field.focus();else location.assign('/archive/#find')
 }
});
const visorPanel=$('.visor');
const activeTrack=$('.edge.flip .track'),thumb=activeTrack.querySelector('i');
let railDrag=null;
// Measure a single upward gesture, ignoring bounce, pauses and tiny reversals.
let lastY=scrollY,turnY=lastY,upSince=0,lastMove=0;
function resetReturn(y){
 lastY=turnY=y;
 upSince=0;
 visorPanel.classList.remove('can-return');
}
function syncReturn(y){
 const now=performance.now(),delta=y-lastY;
 lastY=y;
 if(y<=80||railDrag!==null||overview.open){resetReturn(y);return}
 if(!delta)return;
 if(visorPanel.classList.contains('can-return')){
  turnY=Math.min(turnY,y);
  if(y-turnY>=18)resetReturn(y);
  return
 }
 if(delta>0||now-lastMove>240){
  upSince=0;
  turnY=Math.max(y,y-delta);
 }
 lastMove=now;
 if(delta>=0)return;
 if(!upSince)upSince=now;
 if(now-upSince>=110&&turnY-y>=56){
  visorPanel.classList.add('can-return');
  turnY=y;
 }
}
$('#up').onclick=e=>{
 e.preventDefault();
 resetReturn(0);
 scrollTo(0,0);
 $('#main-content').focus({preventScroll:true})
};
function syncTrack(){
 const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
 const y=Math.max(0,Math.min(max,scrollY));
 syncReturn(y);
 const len=activeTrack.clientHeight;
 thumb.hidden=max<=1||len<60;
 const size=Math.max(18,Math.min(44,len*.1));
 thumb.style.height=size+'px';
 thumb.style.transform='translateY('+Math.round(Math.max(0,len-size)*y/(max||1))+'px)';
 visorPanel.classList.toggle('at-end',hasArticle&&max-scrollY<60)
}
function updateDrag(ev){
 if(railDrag===null)return;
 const r=activeTrack.getBoundingClientRect(),portion=Math.max(0,Math.min(1,(ev.clientY-r.y-railDrag)/Math.max(1,r.height-thumb.offsetHeight)));
 scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*portion)
}
thumb.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 e.preventDefault();railDrag=e.clientY-thumb.getBoundingClientRect().top;
 thumb.setPointerCapture(e.pointerId);
});
thumb.addEventListener('pointermove',updateDrag);
thumb.addEventListener('lostpointercapture',()=>railDrag=null);
new ResizeObserver(syncTrack).observe(document.body);
window.addEventListener('scroll',syncTrack,{passive:true});
window.addEventListener('resize',syncTrack);

// Reuse only the decorative paths. The reading indicator remains on the original track.
for(const shape of document.querySelectorAll('.hud-top > .brow, .map-brow > .brow, .visor > .edge')){
 const light=shape.cloneNode(true);
 light.classList.add('glint');
 light.querySelector('.track i')?.remove();
 shape.after(light)
}


const watch=(el,...args)=>el.addEventListener(...args);
if(hasArticle)startReader();
function startReader(){
 const article=reader;
const scale=document.getElementById('chapter-scale');
if(scale && article){
 const heads=Array.from(article.querySelectorAll('h1,h2,h3'));
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let active=-1, destinations=[], total=0;
 const trigger=scale.querySelector('#chapter-trigger') ;
 const list=scale.querySelector('#chapter-links') ;
 // Keep the strip stationary when the full list opens alongside it.
 const limit=13;
 let first=0, hovering=false;
 const ticks=heads.slice(0,limit).map(()=>{
  const tick=document.createElement('i');
  trigger.append(tick);
  return tick;
 });
 const rows=heads.map((head,n)=>{
  const link=document.createElement('a');
  if(!head.id)head.id='chapter-'+n;
  link.href=n?'#'+encodeURIComponent(head.id):'#top';
  const label=document.createElement('span');
  label.textContent=n?head.innerText:'文章开头';
  link.setAttribute('aria-label',label.textContent);
  link.className='chapter-row';
  if(head.tagName==='H3')link.classList.add('sub');
  link.append(label);
  link.addEventListener('click',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
   e.preventDefault();
   jump(n);
  });
  list.append(link);
  return link;
 });
 function jump(n){
  collapse();
  heads[n].tabIndex=-1;
  heads[n].focus({preventScroll:true});
  scrollTo({top:destinations[n],behavior:'instant'});
  resetReturn(scrollY);
 }
 function sync(){
  const y=Math.max(0,scrollY);
  const next=total<1?0:Math.max(0,destinations.findLastIndex(start=>y>=start-.7));
  if(next!==active){
   rows[active]?.removeAttribute('aria-current');
   active=next;
   rows[active].setAttribute('aria-current','location');
   first=Math.max(0,Math.min(active-Math.floor(limit/2),rows.length-ticks.length));
   ticks.forEach((tick,i)=>{
    tick.classList.toggle('sub',rows[first+i].classList.contains('sub'));
    tick.classList.toggle('current',first+i===active);
   });
  }
  const start=destinations[active],end=destinations[active+1]??total;
  const fraction=Math.max(0,Math.min(1,(y-start)/Math.max(1,end-start)));
  const focus=Math.max(0,Math.min(rows.length-1,active+fraction-.5));
  ticks.forEach((tick,i)=>{
   const strength=Math.exp(-.42*(first+i-focus)**2).toFixed(3);
   if(tick.style.getPropertyValue('--near')!==strength)tick.style.setProperty('--near',strength);
  });
 }
 function measure(){
  const end=scrollY+article .getBoundingClientRect().bottom;
  total=Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,end-innerHeight+24));
  // Keep headings near the upper third, reserving separate stops at the end.
  const offset=Math.max(100,innerHeight*.28);
  const gap=Math.min(54,total/heads.length);
  destinations=heads.map((h,n)=>n?Math.max(0,scrollY+h.getBoundingClientRect().top-offset):0);
  let ceiling=total;
  for(let n=heads.length-1;n>0;n--){
   destinations[n]=Math.min(ceiling,destinations[n]);
   ceiling=Math.max(0,destinations[n]-gap);
  }
  sync();
 }
 function expand(){
  if(!list.hidden)return;
  list.hidden=false;
  trigger.setAttribute('aria-expanded','true');
  const row=rows[active];
  list.scrollTop=row.offsetTop-(list.clientHeight-row.offsetHeight)/2;
 }
 function collapse(){
  list.hidden=true;
  trigger.setAttribute('aria-expanded','false');
 }
 scale.addEventListener('pointerenter',e=>{
  if(e.pointerType==='mouse'){hovering=true;expand()}
 });
 scale.addEventListener('pointerleave',e=>{
  hovering=false;
  if(e.pointerType==='mouse'&&!list.contains(document.activeElement))collapse();
 });
 trigger.addEventListener('click',e=>{
  const i=ticks.indexOf(e.target);
  if(hovering&&i>=0&&e.detail){jump(first+i);return}
  if(!list.hidden&&!hovering&&e.detail){collapse();return}
  expand();
  if(!e.detail)rows[active].focus();
 });
 scale.addEventListener('focusout',e=>{if(!scale.contains(e.relatedTarget))collapse()});
 watch(document,'pointerdown',e=>{if(!scale.contains(e.target))collapse()});
 scale.addEventListener('keydown',e=>{
  if(e.key==='Escape'){collapse();trigger.focus();return}
  const n=e.target===trigger?active:rows.indexOf(e.target);
  const target=({ArrowUp:n-1,ArrowDown:n+1,Home:0,End:rows.length-1}                         )[e.key];
  if(target===undefined)return;
  e.preventDefault();expand();
  rows[Math.min(rows.length-1,Math.max(0,target))].focus();
 });
 if(rows.length>1){
  scale.hidden=false;
  const obs=new ResizeObserver(measure);
  obs.observe(article);
  watch(window,'resize',measure);
  let scheduled=false;
  watch(window,'scroll',()=>{
   if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;sync()})}
  },{passive:true});
  watch(window,'pageshow',measure);
  measure();
 }
}

 {

 const list=document.querySelector('#chapter-links'),strip=document.querySelector('#chapter-trigger');
 function clearTick(){strip.querySelector('.preview')?.classList.remove('preview')}
 function preview(e){
  clearTick();
  const rows=Array.from(list.children),ticks=Array.from(strip.children);
  const selected=rows.indexOf(e.target.closest('.chapter-row'));
  if(selected<0)return;
  const first=rows.indexOf(list.querySelector('[aria-current]'))-ticks.indexOf(strip.querySelector('.current'));
  ticks[selected-first]?.classList.add('preview')
 }
 list.addEventListener('pointerover',preview);
 list.addEventListener('focusin',preview);
 for(const name of ['pointerleave','focusout','click'])list.addEventListener(name,clearTick);
 new MutationObserver(clearTick).observe(list,{attributes:true,attributeFilter:['hidden']});

 }
}
const cards=entries.map((n,i)=>{
 const el=document.createElement('button');el.className='sheet';el.type='button';

 const excerpt=n.excerpt;
 el.previewHTML='<div class="page-shot" aria-hidden="true"><div class="excerpt"><small>'+n.pos+'　'+htmlText(pageTags[i][0]?'#'+pageTags[i][0]:n.topic)+'　'+n.date+'</small><strong>'+htmlText(n.title)+'</strong><p></p></div></div>';
 const safe=document.createElement('span');safe.textContent=excerpt;
 el.previewHTML=el.previewHTML.replace('<p></p>',()=>'<p>'+safe.innerHTML+'</p>');
 el.addEventListener('click',()=>closeOverview(i,true));
 el.dataset.search=[n.title,n.topic,n.excerpt].join(' ').toLowerCase();
 return el
});
const countSections=1+Math.max(0,...entries.map(n=>n.sector));
const across=Math.min(3,countSections),down=Math.ceil(countSections/across);
const columns=4*across,rows=4*down,slots=Array(columns*rows).fill(-1);
sheets.style.width=columns*400+'px';
const graph=entries.map(()=>new Set()),wires=$('#wires'),related=$('#related');
const grids=Array.from(document.querySelectorAll('.note-grid'));
const mini=openMap.querySelector('.note-grid');
const sectors=Array.from({length:countSections},(_,j)=>entries.find(n=>n.sector===j)?.topic||'笔记');
const quadrants=sectors.map((name,j)=>({
 name,x:j%across,y:Math.floor(j/across),members:entries.map((n,i)=>n.sector===j?i:-1).filter(i=>i>=0)
}));
const absoluteIndex=(s,k)=>(Math.floor(s/across)*4+Math.floor(k/4))*columns+s%across*4+k%4;
const tiles=[];
let miniSector=-1;
function setMini(s,force=false){
 if(s===miniSector&&!force)return;
 miniSector=s;
 const sector=quadrants[s];
 for(let k=0;k<16;k++){
  const el=mini.children[k],idx=slots[absoluteIndex(s,k)],n=entries[idx];
  el.className=n?'':'unused';
  el.dataset.group=n?n.group:'';
  el.classList.toggle('here',hasArticle&&idx===current);
  el.classList.toggle('filtered',!!n&&overview.open&&cards[idx].inert)
 }
 if(overview.open)openMap.title=sector.name+' · 收起笔记地图';
}
function buildSectors(){
 quadrants.forEach(({name,x,y,members},j)=>{
  const tile=document.createElement('button');
  const previous=x>0&&sectors[j-1]===name,next=x<across-1&&sectors[j+1]===name;

  tile.className='atlas-block'+(previous?' continuation':'')+(next?' extending':'');tile.type='button';

  tile.style.left=x*1600+'px';
  tile.style.top=y*100/down+'%';
  tile.innerHTML='<span class="sector-title"><b>'+htmlText(name)+'</b><i></i><small></small></span><span class="sector-grid"></span>';
  const grid=tile.lastElementChild;
  for(let k=0;k<16;k++){
   const cell=document.createElement('i'),idx=slots[absoluteIndex(j,k)];
   if(idx>=0){cell.dataset.group=entries[idx].group;cell.dataset.idx=idx;cell.title=entries[idx].pos+' · '+entries[idx].title+(pageTags[idx].length?'  #'+pageTags[idx][0]:'')}
   else cell.className='vacant';
   grid.append(cell)
  }
  tile.addEventListener('click',()=>enterSector(j));
  tile.addEventListener('pointerenter',e=>{if(!pointers.size&&e.pointerType==='mouse'&&level===0)setMini(j)});
  tile.addEventListener('focus',()=>{if(level===0)setMini(j)});
  sheets.append(tile);tiles.push(tile);
  const label=document.createElement('div');label.className='region';

  label.style.left=x*1600+45+'px';
  label.style.top='calc('+y*100/down+'% + 8px)';
  label.innerHTML='<strong>'+htmlText(name)+'</strong><i></i><small>'+quadrants.filter(q=>q.name===name).reduce((n,q)=>n+q.members.length,0)+'</small>';
  if(next)label.style.width='3110px';
  if(previous)label.hidden=true;
  sheets.append(label)
 });
 for(let k=0;k<16;k++)mini.append(document.createElement('i'))
}
function summarize(){
 tiles.forEach((tile,j)=>{
  const sector=quadrants[j];
  let count=0;
  for(const cell of tile.querySelectorAll('[data-idx]')){
   const i=+cell.dataset.idx,match=!cards[i].inert;
   cell.classList.toggle('dim',!match);
   cell.classList.toggle('selected',hasArticle&&i===current);
   if(match)count++
  }
  tile.disabled=!count;
  const sum=entries.filter((n,i)=>sectors[n.sector]===sector.name&&!cards[i].inert).length;
  tile.querySelector('small').textContent=String(sum).padStart(2,'0');
  tile.setAttribute('aria-label','放大'+sector.name+'，'+String.fromCharCode(65+sector.x*4)+(sector.y*4+1)+' 至 '+String.fromCharCode(68+sector.x*4)+(sector.y*4+4)+'，'+count+' 篇');
 });
 setMini(miniSector>=0?miniSector:entries[current].sector,true)
}
function enterSector(j){
 const {x,y}=quadrants[j];
 scale=Math.max(base*Math.max(across,down),Math.min((VW-40)/1600,(VH-48)/(H/down)));
 tx=VW/2-(x+.5)*W*scale/across;ty=VH/2-(y+.5)*H*scale/down;draw();
}
function miniView(){
 const x=clamp(Math.floor((VW/2-tx)/(W*scale)*across),0,across-1);
 const y=clamp(Math.floor((VH/2-ty)/(H*scale)*down),0,down-1);
 setMini(level===0&&scale/base<1.05?entries[current].sector:Math.min(countSections-1,y*across+x));
 scope.hidden=level===0;
 const a=x*W*scale/across+tx,b=y*H*scale/down+ty;
 const u=clamp(-a*across/(W*scale),0,1),v=clamp(-b*down/(H*scale),0,1);
 const r=clamp((VW-a)*across/(W*scale),0,1),d=clamp((VH-b)*down/(H*scale),0,1);
 Object.assign(scope.style,{left:u*100+'%',top:v*100+'%',width:(r-u)*100+'%',height:(d-v)*100+'%'});
}

// Use the same centers for the cards and the edge labels, including the section headers.
const columnCenter=x=>x*400+200+(1.5-x%4)*16;
const rowCenter=(y,pitch)=>(y+.5)*pitch+58-y%4*22;
function coordinateStrip(axis,count){
 const strip=document.createElement('div');
 strip.className='coordinates '+axis;
 strip.setAttribute('aria-hidden','true');
 for(let i=0;i<count;i++){
  const label=document.createElement('span');
  label.textContent=axis==='north'?String.fromCharCode(65+i):String(i+1).padStart(2,'0');
  strip.append(label)
 }
 $('#scene').append(strip);
 return Array.from(strip.children)
}
const xLabels=coordinateStrip('north',columns),yLabels=coordinateStrip('west',rows);
function positionLabels(){
 const cx=i=>level!==0?columnCenter(i):Math.floor(i/4)*1600+coords.x[i%4];
 const cy=i=>level!==0?rowCenter(i,H/rows):Math.floor(i/4)*H/down+coords.y[i%4];
 xLabels.forEach((label,index)=>{
  label.style.transform='translate3d('+Math.round(tx+cx(index)*scale)+'px,0,0)'
 });
 yLabels.forEach((label,index)=>{
  label.style.transform='translate3d(0,'+Math.round(ty+cy(index)*scale)+'px,0)'
 })
}
let level=1,held=-1,pointed=-1,pressTimer,frameLight;
function updateLocation(){
 const n=entries[current];
 openMap.title='笔记地图 · '+n.pos;
 openMap.setAttribute('aria-label','打开笔记地图 · '+n.pos);
 setMini(n.sector,true);
}
function layoutMap(){
 entries.forEach((n,i)=>{
  n.x=n.pos.charCodeAt(0)-65;n.y=Number(n.pos.slice(1))-1;
  n.slot=columns*n.y+n.x;slots[n.slot]=i;
  n.group=toneKey(pageTags[i][0]);
  const card=cards[i];
  card.dataset.group=n.group;
  card.style.left=columnCenter(n.x)+'px';

  card.setAttribute('aria-label',n.pos+' · '+n.title);
  for(const u of n.refs){
   const j=urls.get(u);if(j!==undefined&&j!==i){graph[i].add(j);graph[j].add(i)}
  }
  const head='<span class="spec"><b>'+n.pos+'</b><span>'+htmlText(pageTags[i][0]?'#'+pageTags[i][0]:n.topic)+'</span><time>'+n.date+'</time></span>';
  card.headingHTML='<div class="face" aria-hidden="true">'+head+'<strong>'+htmlText(n.title)+'</strong></div>';
 });
 buildSectors();
 arrange();
 if(hasArticle)updateLocation();else setMini(entries[current]?.sector||0,true);
 search();
}
function arrange(){
 const tall=matchMedia('(max-width:740px) and (orientation:portrait)').matches;
 const pitch=tall?456:300;
 sheets.classList.toggle('map-tall',tall);
 sheets.style.height=(pitch*rows)+'px';
 sheets.style.setProperty('--section-h',pitch*4+'px');
 wires.setAttribute('viewBox','0 0 '+(columns*400)+' '+(pitch*rows));
 cards.forEach((card,i)=>{
  const y=entries[i].y;
  card.style.top=rowCenter(y,pitch)+'px';
 });

}
function route(i,j){
 const a=entries[i],b=entries[j],box=level===2?'.page-shot':'.face';
 const rect=k=>({x:columnCenter(entries[k].x),y:rowCenter(entries[k].y,H/rows),w:171,h:H/rows===456?170:108});
 const p=rect(i),q=rect(j);
 const sx=Math.sign(b.x-a.x),sy=Math.sign(b.y-a.y);
 let path=[];
 if(a.y===b.y&&Math.abs(a.x-b.x)===1){
  path=[[p.x+sx*p.w,p.y],[q.x-sx*q.w,q.y]]
 }else if(a.x===b.x&&Math.abs(a.y-b.y)===1){
  path=[[p.x,p.y+sy*p.h],[q.x,q.y-sy*q.h]]
 }else if(a.x===b.x){
  const s=a.x%2===0?1:-1,m=(a.x+(s>0?1:0))*400;
  path=[[p.x+s*p.w,p.y],[m,p.y],[m,q.y],[q.x+s*q.w,q.y]]
 }else if(a.y===b.y){
  const s=a.y%2===0?1:-1,m=(Math.floor(a.y/2)*2+1)*H/rows+32;
  path=[[p.x,p.y+s*p.h],[p.x,m],[q.x,m],[q.x,q.y+s*q.h]]
 }else{
  const midX=(a.x+(sx>0?1:0))*400;
  const midY=(b.y+(sy<0?1:0))*H/rows+32;
  path=[[p.x+sx*p.w,p.y],[midX,p.y],[midX,midY],[q.x,midY],[q.x,q.y-sy*q.h]];
 }
 const d='M'+path.map(pair=>pair.join(' ')).join(' L');
 return '<path d="'+d+'"/>'+[path[0],path[path.length-1]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="'+Math.max(3,3.3/scale)+'"/>').join('')
}
function showLinks(i,force=false){
 if(pointed===i&&!force)return;
 pointed=i;
 const links=i<0?[]:[...new Set([...graph[i],...shared[i].filter(j=>!cards[j].inert&&!graph[i].has(j)).slice(0,4)])].filter(j=>!cards[j].inert);
 for(const k of mounted){const c=cards[k];c.classList.toggle('origin',k===i);c.classList.toggle('linked',links.includes(k))}
 sheets.classList.toggle('tracing',links.length>0);
 [...mini.children].forEach((cell,k)=>cell.classList.toggle('over',i!==-1&&(slots[absoluteIndex(miniSector,k)]===i||links.includes(slots[absoluteIndex(miniSector,k)]))));
 wires.innerHTML=links.map(j=>route(i,j)).join('');
 related.hidden=i<0;
 if(i>=0){
  const n=entries[i];
  related.textContent=n.pos+'  '+n.title+(pageTags[i][0]?'  #'+pageTags[i][0]:'')+(links.length?'  ·  关联 '+links.map(j=>entries[j].pos).join(' / '):'')
 }
}
function lightCell(){
 if(moving||!level)return;
 cancelAnimationFrame(frameLight);
 frameLight=requestAnimationFrame(()=>{
  let i=held;
  if(i<0&&matchMedia('(hover:hover)').matches)i=cards.indexOf(sheets.querySelector('.sheet:hover'));
  if(i<0)i=cards.indexOf(sheets.querySelector('.sheet:focus-visible'));
  showLinks(!overview.open||busy||(ignoreClick&&held<0)||cards[i]?.inert?-1:i);
 })
}
for(const event of ['pointerover','pointerleave','focusin','focusout'])sheets.addEventListener(event,lightCell);
function setScaleMode(){
 const z=scale/base,k=countSections>1&&z<Math.max(across,down)*.82?0:(scale<.67?1:2);
 if(k===0&&!coords){
  const pitch=H/down,pad=VW<=550?48:61.44,b=1600-2*pad;
  const label=Math.min(176,Math.max(42,Math.min(16,VW/across2)/base));
  sheets.style.setProperty('--label',label+'px');
  const start=label*1.25+pitch*.04,span=pitch-64.8-start;
  coords={x:[0,1,2,3].map(i=>pad+b*(.1115+.259*i)),y:[0,1,2,3].map(i=>start+span*(.10625+.2625*i))};
 }
 if(sheets.dataset.mode!==String(k)){
  level=k;sheets.dataset.mode=k;scene.classList.toggle('broad',k===0);
  showLinks(-1,true)
 }
}
function nearest(){
 let best=current,dist=Infinity;
 cards.forEach((c,i)=>{
  if(c.inert)return;
  const d=Math.hypot(tx+columnCenter(entries[i].x)*scale-VW/2,ty+rowCenter(entries[i].y,H/rows)*scale-VH/2);
  if(d<dist-1){best=i;dist=d}
 });
 return best
}
function changeLevel(k){
 if(sheets.hidden)return;
 const i=pointed>=0?pointed:level<=1&&!cards[current].inert?current:nearest();
 if(k===1){fitAll();return}
 scale=.85;aim(i)
}
const scene=$('#scene'),loc=openMap,scope=document.createElement('span');
scope.id='scope';scope.setAttribute('aria-hidden','true');
const readerCorner=$('.visor .corner'),mapCorner=$('#overview .corner');
const homeLink=readerCorner.querySelector('a.data');
const mapSlot=document.createComment('map');openMap.before(mapSlot);
function dockMap(expanded){
 (expanded?mapCorner:readerCorner).prepend(homeLink);
 if(expanded){
  const r=openMap.getBoundingClientRect();
  openMap.style.setProperty('--from-top',r.top+'px');
  openMap.style.setProperty('--from-right',(innerWidth-r.right)+'px');
  openMap.autofocus=true;overview.prepend(openMap);
 }else{
  openMap.autofocus=false;mapSlot.after(openMap);
  [...mini.children].forEach(cell=>cell.classList.remove('filtered','over'));
 }
 openMap.classList.toggle('locator',expanded);
 openMap.setAttribute('aria-expanded',String(expanded));
 openMap.setAttribute('aria-controls','overview');
 openMap.title=expanded?'收起笔记地图 · 可拖动视野框':'笔记地图';
 openMap.setAttribute('aria-label',expanded?'收起笔记地图':'打开笔记地图'+(hasArticle?' · '+entries[current].pos:''));
}
openMap.setAttribute('aria-expanded','false');
openMap.setAttribute('aria-controls','overview');
overview.addEventListener('close',()=>{if(!overview.open&&overview.contains(openMap))dockMap(false)});

let scale=1,base=1,tx=0,ty=0,W=0,H=0,VW=0,VH=0,ready=false;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const pointers=new Map();
const mounted=new Set();
let nextFrame=0,moving=false,settleTimer,activePointer=null,coords=null;
function requestDraw(){
 if(!moving){
  moving=true;scene.classList.add('moving');
  cancelAnimationFrame(frameLight);showLinks(-1);
 }
 if(!nextFrame)nextFrame=requestAnimationFrame(()=>{nextFrame=0;draw()});
 clearTimeout(settleTimer);
 settleTimer=setTimeout(()=>{
  moving=false;scene.classList.remove('moving');lightCell()
 },135)
}
function renderCards(){
 const pitch=H/rows;
 const left=-tx/scale-235,right=(VW-tx)/scale+235;
 const top=-ty/scale-pitch*.67,bottom=(VH-ty)/scale+pitch*.67;
 const minCol=Math.max(0,Math.floor(left/400)),maxCol=Math.min(columns-1,Math.floor(right/400));
 const minRow=Math.max(0,Math.floor(top/pitch)),maxRow=Math.min(rows-1,Math.floor(bottom/pitch));
 const keep=new Set();
 if(level>0)for(let y=minRow;y<=maxRow;y++)for(let x=minCol;x<=maxCol;x++){
  const i=slots[y*columns+x];if(i<0)continue;
  const n=entries[i],cx=columnCenter(x),cy=rowCenter(y,pitch);
  if(cx<left||cx>right||cy<top||cy>bottom)continue;
  keep.add(i)
 }
 for(const i of mounted){
  if(keep.has(i))continue;
  const card=cards[i];card.remove();card.replaceChildren();card.rendered=0;mounted.delete(i)
 }
 for(const i of keep){
  const card=cards[i];
  if(card.rendered!==level){
   card.innerHTML=level===1?card.headingHTML:card.previewHTML;
   card.rendered=level
  }
  if(!mounted.has(i)){sheets.append(card);mounted.add(i)}
 }
}

let gesture=null,ignoreClick=false;
function draw(){
 if(!W||!H||!overview.open||sheets.hidden)return;
 setScaleMode();
 // Half a tile of space at the edge lets even a corner note reach the center.
 const limit=(offset,size,view,steps)=>{
  const buffer=Math.min(size/(2*steps),view*.5);
  return clamp(offset,buffer-size,view-buffer)
 };
 tx=limit(tx,W*scale,VW,columns);ty=limit(ty,H*scale,VH,rows);
 sheets.style.transform='translate3d('+tx+'px,'+ty+'px,0) scale('+scale+')';
 renderCards();positionLabels();
 // Keep the dot mesh on a stationary layer while the notes move.
 miniView();
 const factor=Math.round(100*scale/base)+'%';if($('#factor').value!==factor)$('#factor').value=factor;
 $('#minus').disabled=scale<=base+.0001;
 $('#plus').disabled=scale>=maxScale()-.0001;
}
function maxScale(){return Math.max(base*5,1.4)}
function fitAll(){
 scale=base;tx=(VW-W*scale)/2;ty=(VH-H*scale)/2;draw()
}
function resizeScene(){
 if(!overview.open||sheets.hidden)return;
 const z=scale/base,centerX=(VW/2-tx)/(scale*W),centerY=(VH/2-ty)/(scale*H);
 const prevW=W,prevH=H;
 VW=scene.clientWidth;VH=scene.clientHeight;W=sheets.offsetWidth;H=sheets.offsetHeight;
 if(!W||!H)return;
 coords=null;
 const inset=VW<=550?22:30;
 base=Math.min(Math.max(1,VW-2*inset)/W,Math.max(1,VH-2*inset)/H,1.26);
 if(!ready||prevW!==W||prevH!==H||Math.abs(z-1)<.0001){ready=true;fitAll();return}
 scale=clamp(z*base,base,maxScale());
 tx=VW/2-centerX*W*scale;ty=VH/2-centerY*H*scale;draw()
}
function zoomAt(next,x=VW/2,y=VH/2,defer=false){
 if(next<=base){scale=base;tx=(VW-W*scale)/2;ty=(VH-H*scale)/2;defer?requestDraw():draw();return}
 const k=clamp(next,base,maxScale())/scale;
 tx=x-(x-tx)*k;ty=y-(y-ty)*k;scale*=k;defer?requestDraw():draw()
}
function aim(i,detail=false){
 const n=cards[i];if(!n||n.inert)return;
 if(detail)scale=clamp((VW-74)/342,.71,1.12);
 tx=VW/2-scale*columnCenter(entries[i].x);
 ty=VH/2-scale*rowCenter(entries[i].y,H/rows);draw()
}
function reveal(n){
 if(!n)return;
 const rect=n.getBoundingClientRect(),box=scene.getBoundingClientRect();
 if(rect.top<box.top||rect.left<box.left||rect.right>box.right||rect.bottom>box.bottom)aim(cards.indexOf(n));
}
$('#fit').onclick=()=>{filter.value='';search();resizeScene();fitAll()};
$('#locate').onclick=()=>{filter.value='';search();resizeScene();aim(current,true)};
$('#minus').onclick=()=>zoomAt(scale/1.3);
$('#plus').onclick=()=>zoomAt(scale*1.3);
new ResizeObserver(resizeScene).observe(scene);
function local(e){
 const r=scene.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}
}
scene.addEventListener('wheel',e=>{
 e.preventDefault();if(busy)return;
 const p=local(e),delta=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?VH:1);
 if(e.shiftKey){tx-=e.deltaX||delta;requestDraw();return}
 zoomAt(scale*Math.exp(-clamp(delta*(e.ctrlKey?.009:.0018),-.5,.5)),p.x,p.y,true)
},{passive:false});
function pair(){
 const [a,b]=pointers.values();if(!b)return {...a,d:0};
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}
}
function begin(){
 gesture={...pair(),tx,ty,scale};
 if(pointers.size>1)ignoreClick=true;
}
scene.addEventListener('pointerdown',e=>{
 if(e.button!==0||busy||pointers.size>=2)return;
 if(!pointers.size)ignoreClick=false;
 held=-1;showLinks(-1);clearTimeout(pressTimer);
 if(e.pointerType==='touch'&&!pointers.size){
  const k=cards.indexOf(e.target.closest('.sheet'));
  if(k>=0)pressTimer=setTimeout(()=>{held=k;ignoreClick=true;showLinks(k)},380)
 }
 pointers.set(e.pointerId,local(e));begin();
 // Capture on the pressed card so an ordinary click still opens it.
 (e.target.closest('.sheet,.atlas-block')||scene).setPointerCapture(e.pointerId)
});
scene.addEventListener('pointermove',e=>{
 if(!pointers.has(e.pointerId)||!gesture){if(e.pointerType==='mouse'&&!pointers.size&&ignoreClick){ignoreClick=false;lightCell()}return;}
 pointers.set(e.pointerId,local(e));
 const p=pair(),g=gesture;
 if(!ignoreClick&&Math.hypot(p.x-g.x,p.y-g.y)<5)return;
 clearTimeout(pressTimer);held=-1;showLinks(-1);ignoreClick=true;scene.classList.add('dragging');
 scale=clamp(g.scale*(g.d?p.d/g.d:1),base,maxScale());
 if(g.d&&scale===base){tx=(VW-W*scale)/2;ty=(VH-H*scale)/2;requestDraw();return}
 tx=p.x-(g.x-g.tx)*scale/g.scale;ty=p.y-(g.y-g.ty)*scale/g.scale;requestDraw()
});
function finish(e){
 if(!pointers.delete(e.pointerId))return;clearTimeout(pressTimer);
 if(pointers.size)begin();else{gesture=null;scene.classList.remove('dragging')}
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(name,finish);
scene.addEventListener('click',e=>{
 if(e.detail&&ignoreClick){e.preventDefault();e.stopPropagation();ignoreClick=false}
},true);
let miniDrag=null,skipMapClick=false;
loc.addEventListener('pointerdown',e=>{
 skipMapClick=false;if(!overview.open||e.button!==0||busy)return;
 const b=mini.getBoundingClientRect();
 miniDrag={x:e.clientX,y:e.clientY,tx,ty,b,id:e.pointerId,drag:false};
 loc.setPointerCapture(e.pointerId)
});
loc.addEventListener('pointermove',e=>{
 const m=miniDrag;if(!m||e.pointerId!==m.id)return;
 const dx=e.clientX-m.x,dy=e.clientY-m.y;
 if(!m.drag&&Math.hypot(dx,dy)<3)return;
 m.drag=true;skipMapClick=true;tx=m.tx-dx*W*scale/across/m.b.width;ty=m.ty-dy*H*scale/down/m.b.height;requestDraw()
});
loc.addEventListener('pointerup',()=>{miniDrag=null});
loc.addEventListener('pointercancel',()=>miniDrag=null);
scene.addEventListener('focusin',e=>{if(e.target.matches('.sheet:focus-visible'))reveal(e.target)});

window.addEventListener('resize',()=>{
 if(overview.open){
  openMap.style.removeProperty('--from-top');
  openMap.style.removeProperty('--from-right')
 }
 arrange();resizeScene()
});
layoutMap();mini.append(scope);
function search(){
 held=-1;showLinks(-1,true);const q=filter.value.toLowerCase().trim();
 let count=0;
 cards.forEach((card,i)=>{
  const n=entries[i];
  card.inert=/^[a-l](?:[1-9]|1[0-2])$/.test(q)?n.pos.toLowerCase()!==q:!(card.dataset.search+' '+sectors[n.sector]+' '+pageTags[i].join(' ')).toLowerCase().includes(q);

  if(!card.inert)count++;
  if(hasArticle&&i===current)card.setAttribute('aria-current','page');else card.removeAttribute('aria-current')
 });
 summarize();
 $('#total').textContent=String(count).padStart(2,'0');
 sheets.hidden=count===0;
 $('#empty').hidden=count!==0;
 lightCell();
}
async function openOverview(){
 if(overview.open||busy)return;
 busy=true;held=-1;ignoreClick=false;filter.value='';$('#locate').hidden=!hasArticle;search();
 dockMap(true);overview.showModal();overview.scrollTop=0;lightCell();
 resizeScene();
 if(entries.length===1)aim(0,true);
 busy=false;lightCell()
}
async function closeOverview(i,choose=false){
 if(!overview.open||busy)return;
 busy=true;
 held=-1;showLinks(-1);if(choose&&(!hasArticle||i!==current)){location.assign(entries[i].url);busy=false;return}

 cancelAnimationFrame(nextFrame);nextFrame=0;overview.close();dockMap(false);setMini(entries[current]?.sector||0,true);openMap.focus({preventScroll:true});busy=false
}
openMap.addEventListener('click',ev=>{
 if(skipMapClick&&ev.detail){skipMapClick=false;return}
 if(overview.open)closeOverview(current);else openOverview()
});
overview.addEventListener('cancel',e=>{e.preventDefault();closeOverview(current)});

overview.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.target!==filter&&['+','=','-','0'].includes(e.key)){
  e.preventDefault();if(e.key==='0')fitAll();else zoomAt(scale*(e.key==='-'?1/1.3:1.3));return
 }
 if(e.target!==filter&&/^[1-2]$/.test(e.key)){changeLevel(Number(e.key));return}
 if(e.key==='/'&&e.target!==filter){e.preventDefault();filter.focus();return}
 const visible=cards.filter(c=>!c.inert);
 if(e.target===filter&&e.key==='Enter'&&visible.length){e.preventDefault();visible[0].click();return}
 if(level===0&&e.target!==filter&&e.key.startsWith('Arrow')){
  e.preventDefault();
  const target=Math.max(0,tiles.indexOf(e.target));
  const step=({ArrowLeft:-1,ArrowRight:1,ArrowDown:across,ArrowUp:-across})[e.key];
  const next=tiles[target+step];if(next&&!next.disabled)next.focus({preventScroll:true});return;
 }
 const step=columns;
 const diff=({ArrowLeft:-1,ArrowRight:1,ArrowDown:step,ArrowUp:-step})[e.key];
 if(diff===undefined||e.target===filter&&e.key!=='ArrowDown')return;
 e.preventDefault();const idx=visible.indexOf(e.target);
 if(idx<0){cards[nearest()]?.focus({preventScroll:true});return}
 const start=entries[cards.indexOf(e.target)].slot;
 for(let k=start+diff;k>=0&&k<slots.length;k+=diff){
  const target=cards[slots[k]];
  if(target&&!target.inert){if(!target.isConnected)aim(cards.indexOf(target));target.focus({preventScroll:true});return}
 }
});
filter.addEventListener('input',()=>{
 search();resizeScene();
 const found=cards.filter(c=>!c.inert);
 if(found.length===1)aim(cards.indexOf(found[0]),true);
 else if(found.length&&tiles.filter(t=>!t.disabled).length===1)enterSector(tiles.findIndex(t=>!t.disabled));
 else fitAll()
});
