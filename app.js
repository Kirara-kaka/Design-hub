'use strict';
const $ = sel => document.querySelector(sel);
const icons = {
  overview:'M3 4h10v16H3z M17 4h4v6h-4z M17 14h4v6h-4z',
  check:'M4 12l5 5L20 6',
  sliders:'M3 7h4 M11 7h10 M3 17h10 M17 17h4 M7 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M13 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  layers:'M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',
  grid:'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  bookmark:'M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4z',
  search:'M18.5 10.5a8 8 0 1 1-16 0 8 8 0 0 1 16 0z M16.4 16.4L22 22',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5',
  moon:'M21 13A9 9 0 0 1 11 3a9.1 9.1 0 1 0 10 10z',
  left:'M21 12H3 M11 4l-8 8 8 8', right:'M3 12h18 M13 4l8 8-8 8',
  up:'M6 18 18 6 M6 6h12v12', down:'M6 9l6 6 6-6', close:'M5 5l14 14 M19 5 5 19'
};
const icon=(name,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
document.querySelectorAll('i[data-icon]').forEach(n=>n.outerHTML=icon(n.dataset.icon,18));
const html = val => String(val).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const main=$('main'), viewer=$('#viewer');
const read=(key,def)=>{try{return JSON.parse(localStorage.getItem('dh:'+key))??def}catch{return def}};
const write=(key,value)=>{try{localStorage.setItem('dh:'+key,JSON.stringify(value));return true}catch{return false}};
function localFavorites(){
  try{return new Set(Catalog.savedRepos(read('saved',[])))}
  catch{return new Set()}
}
let saved=localFavorites();
let projects=[],current=0,screen="",album=false,mode='byProject',onlySaved=false,pop=null,timer;
function notify(msg){
  const box=$('.toast');box.hidden=false;box.textContent=msg;
  clearTimeout(timer);timer=setTimeout(()=>box.hidden=true,2000);
}
function theme(light){
  const key=light?'latte':'frappe';
  document.documentElement.dataset.theme=key;
  $('meta[name=theme-color]').content=light?'#eff1f5':'#303446';
  $('#theme').innerHTML=icon(light?'moon':'sun');
  $('#theme').setAttribute('aria-label',light?'切换到深色':'切换到浅色');
  return key;
}
theme(read('theme','frappe')==='latte');
$('#theme').onclick=()=>write('theme',theme(document.documentElement.dataset.theme!=='latte'));
const category=$('#category'),picker=$('#categoryPicker'),choices=$('#choices');
const desktop=matchMedia('(min-width:820px)');
let overviewY=0;
if('scrollRestoration' in history)history.scrollRestoration='manual';

// Keep the current scroll range valid *before* removing a row, including
// when the address bar has collapsed and the visible viewport is taller.
function reservePosition(y){
  const root=document.documentElement;
  if(y<=0){root.style.removeProperty('--scroll-floor');return}
  const viewport=Math.ceil(Math.max(innerHeight,root.clientHeight,window.visualViewport?.height||0));
  root.style.setProperty('--scroll-floor','calc(max(100vh, '+viewport+'px) + '+(Math.ceil(y)+1)+'px)');
}
function restorePosition(y){
  const goal=Math.max(0,y);
  reservePosition(goal);
  if(Math.abs(window.scrollY-goal)>.5)window.scrollTo({top:goal,behavior:'instant'});
}

const list=(value=category.value)=>Catalog.filter(projects,value,$('#query').value,onlySaved?saved:null);
const titleOf=s=>s.title||s.type;
const encodedPath=s=>s.path.split('/').map(encodeURIComponent).join('/');
function image(p,i){
  const s=p.screens[i];
  const url=window.DESIGN_HUB_PREVIEW&&p.offline?.[i]||'https://raw.githubusercontent.com/'+p.repo+'/'+p.ref+'/'+encodedPath(s);
  return '<img data-project="'+p.id+'" data-shot="'+i+'" loading="lazy"  alt="'+html(p.name+' · '+titleOf(s))+'" src="'+html(url)+'" referrerpolicy="no-referrer" decoding="async">';
}
function shot(p,i){
  return '<button class="shot" data-zoom="'+p.id+','+i+'" aria-label="放大 '+html(p.name+' · '+titleOf(p.screens[i]))+'">'+image(p,i)+'</button>';
}
function mark(p){
  const active=saved.has(p.repo);
  return '<button class="mark" aria-label="'+(active?'取消收藏 ':'收藏 ')+html(p.name)+'" aria-pressed="'+active+'" data-save="'+p.id+'">'+icon('bookmark')+'</button>';
}
const pad=n=>String(n).padStart(2,'0');
const count=(i,n)=>'<span class="position"><b>'+pad(i+1)+'</b> / '+pad(n)+'</span>';
function showOverview(all){
  main.innerHTML='<section class="overview" aria-label="项目总览">'+all.map(p=>{
    const n=p.screens.length,preview=p.screens.slice(0,3);
    return `<article class="tile">
      <button data-go="${p.id}" aria-label="查看 ${html(p.name)}，${html(p.category)}，${n} 张截图">
        <span class="mini size${preview.length}">${preview.map((_,i)=>image(p,i)).join('')}</span>
        <span class="tile-name">${html(p.name)}</span>
        <span class="tile-meta">${html(p.category)} · ${n} 张</span>
      </button>
      ${mark(p)}
    </article>`;
  }).join('')+'</section>';
}
function showProject(p,all,turn){
  const idx=all.indexOf(p),n=p.screens.length;
  const dots=all.length<=7?'<div class="dots">'+all.map((a,i)=>'<button data-go="'+a.id+'" aria-label="'+html(a.name)+'" aria-current="'+(idx===i)+'"></button>').join('')+'</div>':count(idx,all.length);
  const photos=album
    ? '<div class="album">'+p.screens.map((s,i)=>'<figure>'+shot(p,i)+'<figcaption>'+html(titleOf(s))+'</figcaption></figure>').join('')+'</div>'
    : '<div class="stage size'+Math.min(3,n)+'">'+p.screens.slice(0,3).map((_,i)=>shot(p,i)).join('')+'</div>';
  const notes=p.screens.map(s=>s.note?'<p><b>'+html(titleOf(s))+'</b>'+html(s.note)+'</p>':'').join('');
  const part=document.createElement("template");
  part.innerHTML=`<article class="project">
    <div class="headline"><div><h1 aria-live="polite">${html(p.name)}</h1>
    <div class="meta">${html(p.category)}<span>Android</span><a href="https://github.com/${p.repo}" target="_blank" rel="noopener">GitHub ${icon('up',15)}</a></div></div>
    <div class="actions">${n>3?`<button class="album-toggle" data-album aria-expanded="${album}">${icon(album?'layers':'grid',15)}${album?'收起':'全部 '+n+' 张'}</button>`:''}${mark(p)}</div></div>
    ${photos}
    <div class="pager">${all.length<2?count(0,1):`<button data-step="-1" aria-label="上一个项目" class="round">${icon('left')}</button>${dots}<button data-step="1" aria-label="下一个项目" class="round next">${icon('right')}</button>`}</div>
    ${notes?`<details><summary>设计观察 ${icon('down',18)}</summary>${notes}</details>`:''}
  </article>`;
  const card=main.querySelector('.project'),next=part.content.firstElementChild;
  if(!turn||!card){main.replaceChildren(next);return}
  // The pager stays mounted (including the focused arrow or dot).
  card.querySelector('.headline').replaceWith(next.querySelector('.headline'));
  card.querySelector('.stage,.album').replaceWith(next.querySelector('.stage,.album'));
  card.querySelector('details')?.remove();
  if(next.querySelector('details'))card.append(next.querySelector('details'));
  const pager=card.querySelector('.pager');
  for(const b of pager.querySelectorAll('[data-go]'))b.setAttribute('aria-current',+b.dataset.go===p.id);
  if(!pager.querySelector('.dots'))pager.replaceChildren(...next.querySelector('.pager').childNodes);
}
function showGallery(all,types){
  const group=Catalog.entries(all,screen);
  const previousStrip=main.querySelector('.categories');
  const left=previousStrip?.scrollLeft||0;
  const same=previousStrip?.children.length===types.length&&types.every((t,i)=>previousStrip.children[i].firstChild.textContent===t);
  const markup=types.map((l,i)=>'<button data-screen="'+i+'" aria-pressed="'+(l===screen)+'">'+html(l)+'<small>'+Catalog.entries(all,l).length+'</small></button>').join('');
  const pictures=group.map(({id,s})=>{
      const p=projects[id],item=p.screens[s];
      return '<figure>'+shot(p,s)+'<figcaption class="caption"><button class="open" data-go="'+id+'"><span>'+html(p.name)+(item.title?'<small>'+html(item.title)+'</small>':'')+'</span></button>'+mark(p)+'</figcaption></figure>';
    }).join('');
  if(!same)main.innerHTML='<div class="categories" aria-label="页面类型">'+markup+'</div><div class="gallery"></div>';
  const strip=main.querySelector('.categories');
  if(same){
    for(const [i,child] of [...strip.children].entries()){
      child.setAttribute('aria-pressed',types[i]===screen);
      child.querySelector('small').textContent=Catalog.entries(all,types[i]).length;
    }
  }
  main.querySelector('.gallery').innerHTML=pictures;
  const active=strip.querySelector('[aria-pressed=true]');
  const low=active.offsetLeft+active.offsetWidth-strip.clientWidth+4;
  const high=active.offsetLeft-4;
  const target=Math.max(0,Math.min(high,Math.max(low,same?left:0)));
  if(Math.abs(strip.scrollLeft-target)>1)strip.scrollTo({left:target,behavior:same&&moving()?'smooth':'instant'});
}
function renderStatic(turn=false){
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.id===mode));
  $('#saved').setAttribute('aria-pressed',onlySaved);
  $('#backup').hidden=!onlySaved;
  if(!onlySaved)$('#backup').open=false;
  $('#exportSaved').disabled=!saved.size;
  const all=list(),types=Catalog.types(all);
  $('#categoryText').textContent=category.value||'全部分类';
  $('#counts').textContent=all.length+' 个项目 · '+Catalog.count(all)+' 张截图';
  if(!all.length){
    main.innerHTML='<p class="status">'+(onlySaved&&!saved.size?'收藏的项目会出现在这里':'当前筛选下没有匹配的项目')+'</p><button class="primary" data-reset>查看全部项目</button>';
    return;
  }
  if(!types.includes(screen))screen=types[0];
  const p=all.find(a=>a.id===current)||all[0];
  if(current!==p.id||p.screens.length<=3)album=false;
  current=p.id;
  if(mode==='overview')showOverview(all);
  else if(mode==='byScreen')showGallery(all,types);
  else showProject(p,all,turn);
}
function sequence(){
  return mode==='byScreen'?Catalog.entries(list(),screen):Catalog.entries([projects[current]]);
}
function step(delta){if(closingPhoto)return;
  const all=list();if(!all.length)return;
  if(pop){
    const slides=sequence(),idx=slides.findIndex(o=>o.id===pop.id&&o.s===pop.s);
    pop=slides[(idx+delta+slides.length)%slides.length];
    slideImage(delta);return;
  }
  if(mode==='byScreen'){
    const types=Catalog.types(all);
    screen=types[(types.indexOf(screen)+delta+types.length)%types.length];
  }else{
    current=all[(all.findIndex(p=>p.id===current)+delta+all.length)%all.length].id;
    album=false;
  }
  render(delta,mode==='byScreen'?'type':'turn');
}
function drawZoom(){
  const {id,s}=pop,p=projects[id],item=p.screens[s],slides=sequence();
  const idx=slides.findIndex(o=>o.id===id&&o.s===s);
  const url='https://github.com/'+p.repo+'/blob/'+p.ref+'/'+encodedPath(item);
  const btn=(dir,name)=>slides.length===1?'':`<button class="round" data-step="${dir}" aria-label="${name}">${icon(dir<0?'left':'right')}</button>`;
  viewer.innerHTML=`<div class="viewbar"><button class="round" data-close aria-label="关闭">${icon('close')}</button><h2>${html(p.name)}</h2>
    <a href="${url}" target="_blank" rel="noopener" aria-label="查看截图来源">${icon('up')}</a></div>
    <div class="full">${image(p,s)}</div>
    <div class="switcher">${btn(-1,'上一张')}<span aria-live="polite">${html(titleOf(item))}　${idx+1} / ${slides.length}</span>${btn(1,'下一张')}</div>`;
}
viewer.onclose=()=>{if(!viewer.open){pop=null;closingPhoto=false}};
function reset(){
  onlySaved=false;album=false;current=0;screen='';category.value='';$('#filter').hidden=true;$('#query').value='';overviewY=0;render();
}
function positionPicker(){
  if(!desktop.matches){picker.removeAttribute('style');return}
  const rect=category.getBoundingClientRect();
  picker.style.left=Math.max(12,Math.min(rect.left,innerWidth-324))+'px';
  picker.style.top=Math.max(12,Math.min(rect.bottom+8,innerHeight-picker.offsetHeight-12))+'px';
}
category.onclick=()=>{
  const matching=list('');
  const counts=Catalog.categoryCounts(projects,matching);
  choices.innerHTML=[['',matching.length],...counts].map(([value,n])=>{
    const selected=category.value===value;
    return `<button value="${html(value)}" aria-pressed="${selected}">
      <span>${html(value||'全部分类')}</span><small>${n}</small>${selected?icon('check',18):''}
    </button>`;
  }).join('');
  const active=choices.querySelector('[aria-pressed=true]');
  active.autofocus=true;
  category.setAttribute('aria-expanded','true');
  picker.showModal();
  positionPicker();
  active.scrollIntoView({block:'nearest'});
  showSheet();
};
window.addEventListener('resize',()=>{if(picker.open)positionPicker()});
picker.onclose=()=>category.setAttribute('aria-expanded','false');
picker.onclick=e=>{
  if(e.target!==picker||closingSheet)return;
  const r=picker.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)hideSheet();
};
$('#closePicker').onclick=()=>hideSheet();
choices.onclick=e=>{
  const choice=e.target.closest('button');if(!choice)return;
  hideSheet();
  if(category.value===choice.value)return;
  category.value=choice.value;album=false;overviewY=0;render(0,'filter');
};
choices.onkeydown=e=>{
  const buttons=[...choices.children],i=buttons.indexOf(e.target),n=buttons.length;
  const moves={ArrowUp:(i+n-1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1};
  if(Object.hasOwn(moves,e.key)){e.preventDefault();buttons[moves[e.key]].focus()}
};
$('#home').onclick=()=>{mode='byProject';reset();restorePosition(0)};
$('#saved').onclick=()=>{onlySaved=!onlySaved;overviewY=0;render()};
// Remember the previous gallery for the browser / Android Back action.
function openProject(id){
  if(mode==='byProject'){
    if(current===id)return;
    const direction=Math.sign(id-current);
    current=id;album=false;
    render(direction,'turn');
    main.querySelector('.dots [aria-current=true]')?.focus({preventScroll:true});
    return;
  }
  if(mode!=='byProject'){
    try{
      history.replaceState({view:mode,y:window.scrollY,screen},'');
      history.pushState({view:'byProject',repo:projects[id].repo},'');
    }catch{} // Some local file viewers do not support history.
  }
  const from=mode==='overview'?rects(main.querySelector('[data-go="'+id+'"] .mini')):null;
  current=id;album=false;changeMode('byProject',from,true);$('#byProject').focus({preventScroll:true});
}
window.addEventListener('popstate',e=>{
  const state=e.state;
  if(!state||!['overview','byScreen','byProject'].includes(state.view))return;
  if(viewer.open)viewer.close();
  if(picker.open)picker.close();
  const p=projects.find(p=>p.repo===state.repo);
  if(p)current=p.id;
  if(state.screen)screen=state.screen;
  album=false;mode=state.view;render(0,'mode',null,state.y||0);
});
function changeMode(next,from,enterProject=false){
  if(mode===next)return;
  const y=window.scrollY;
  if(mode==='overview')overviewY=y;
  mode=next;
  const target=enterProject?0:next==='overview'&&overviewY?overviewY:y;
  render(0,'mode',from,target);
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>changeMode(b.id));
$('#search').onclick=()=>{
  if(!$('#filter').hidden){$('#dismiss').click();return}
  toggleSearch(true);$('#query').focus();
};
$('#query').oninput=()=>{overviewY=0;render(0,'typing')};
$('#dismiss').onclick=()=>{overviewY=0;$('#query').value='';toggleSearch(false);render(0,'typing');$('#search').focus()};
document.addEventListener('error',e=>{
  if(e.target.tagName!=='IMG')return;
  const img=e.target,p=projects[+img.dataset.project],item=p?.screens[+img.dataset.shot];
  if(item&&!img.dataset.retried){
    img.dataset.retried='yes';
    img.src='https://cdn.jsdelivr.net/gh/'+p.repo+'@'+p.ref+'/'+encodedPath(item);
    return;
  }
  const span=document.createElement('span');span.className='missing';
  span.textContent=img.closest('.mini')?'暂无预览':img.closest('.full')?'图片加载失败，可点右上角查看原图':'图片未载入 · 点按重试';
  span.title=img.alt;img.replaceWith(span);
},true);
let start=null,stopTap=0;
document.addEventListener('touchstart',e=>{
  start=e.touches.length===1&&e.target.closest('.stage,.full')?e.touches[0]:null;
},{passive:true});
document.addEventListener('touchend',e=>{
  if(!start)return;
  const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;start=null;
  if(Math.abs(x)>55&&Math.abs(x)>1.8*Math.abs(y)&&(window.visualViewport?.scale??1)<=1){
    stopTap=performance.now()+300;step(x<0?1:-1);
  }
},{passive:true});
document.addEventListener('keydown',e=>{
  if(picker.open||closingPhoto)return;
  if(e.target.tagName==='INPUT'){if(e.key==='Escape')$('#dismiss').click();return}
  if(mode!=='overview'&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if('reset'in d)reset();
  if('close'in d)hidePhoto();
  if('zoom'in d&&performance.now()>stopTap){
    const [id,s]=d.zoom.split(',').map(Number);pop={id,s};drawZoom();viewer.showModal();showPhoto(b);
  }
  if('step'in d)step(+d.step);
  if('go'in d)openProject(+d.go);
  if('album'in d){album=!album;render(0,'album')}
  if('screen'in d){const types=Catalog.types(list()),i=types.indexOf(screen);if(+d.screen===i)return;screen=types[+d.screen];render(Math.sign(+d.screen-i),'type')}
  if('save'in d){
    const repo=projects[+d.save].repo,on=!saved.has(repo);
    if(on)saved.add(repo);else saved.delete(repo);
    const persisted=write('saved',[...saved]);
    $('#backupStatus').hidden=true;
    notify(!persisted?'仅在本次浏览中生效':on?'已收藏到此浏览器':'已取消收藏');
    if(onlySaved)render();else document.querySelectorAll('[data-save="'+d.save+'"]').forEach(el=>el.replaceWith(makeMark(projects[+d.save])));
    if(moving())main.querySelectorAll('[data-save="'+d.save+'"] svg').forEach(el=>run(el,[{transform:'scale(.72)'},{transform:'scale(1.22)',offset:.5},{transform:'scale(1)'}],290));
  }
});
function makeMark(p){
  const wrapper=document.createElement('div');wrapper.innerHTML=mark(p);return wrapper.firstElementChild;
}
function backupMessage(message){
  const status=$('#backupStatus');status.textContent=message;status.hidden=false;
}
$('#backup').ontoggle=()=>{$('#backupStatus').hidden=true};
$('#exportSaved').onclick=()=>{
  const data=JSON.stringify(Catalog.backup([...saved]),null,2);
  const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;
  link.download='Design-Hub-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  backupMessage('已请求下载 '+saved.size+' 个收藏，请在浏览器下载记录里确认。');
};
$('#importSaved').onclick=()=>$('#backupFile').click();
$('#backupFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(file.size>2*1024*1024)return backupMessage('备份过大，请选择 2 MB 以内的 JSON 文件。');
  try{
    const doc=JSON.parse(await file.text());
    const merged=Catalog.mergeBackup([...saved],doc,projects);
    const added=merged.length-saved.size;
    const known=new Set(projects.map(p=>p.repo)),other=merged.filter(repo=>!known.has(repo)).length;
    const persisted=write('saved',merged);
    saved=new Set(merged);render();
    backupMessage('已合并，新增 '+added+' 个收藏。'+(other?'其中 '+other+' 个项目暂未收录，已保留。':'')+
      (persisted?'':'浏览器禁止存储，合并结果仅本次有效。'));
  }catch{backupMessage('无法读取这份备份。请选择 Design Hub 导出的 JSON 文件。')}
};
window.addEventListener('storage',e=>{
  if(e.key!=='dh:saved'&&e.key!==null)return;
  saved=localFavorites();
  if(viewer.open)viewer.close();
  if(projects.length)render();
});
const prefersStill=matchMedia('(prefers-reduced-motion:reduce)');
let previous=null,closingPhoto=false,closingSheet=false,drag=null;
const moving=()=>!prefersStill.matches&&typeof Element.prototype.animate==='function';
const ease='cubic-bezier(.2,0,0,1)',snap='cubic-bezier(.18,.82,.18,1)',spring='cubic-bezier(.22,.95,.26,1.09)',out='cubic-bezier(.35,0,.9,.64)';
const pageDuration=300;
const $$=(q,root=document)=>Array.from(root.querySelectorAll(q));
function run(el,frames,ms,easing=ease,delay=0){
  return el.animate(frames,{duration:ms,easing,delay,fill:'backwards'});
}
function cancel(el){
  if(el?.getAnimations)el.getAnimations().forEach(a=>a.cancel());
}
function pill(animated){
  const target=$('nav button[aria-pressed=true]'),cap=$('#capsule');
  if(!target||!cap)return;
  const old=cap.getBoundingClientRect(),parent=$('nav').getBoundingClientRect();
  cancel(cap);
  const x=target.offsetLeft,w=target.offsetWidth;
  cap.style.left=x+'px';cap.style.width=w+'px';
  if(!animated||!moving()||!old.width)return;
  const dx=old.left-parent.left-x+(old.width-w)/2;
  if(Math.abs(dx)<1)return;
  const frames=[{transform:'translateX('+dx+'px) scaleX('+old.width/w+')'}];
  frames.push({transform:'translateX('+dx*.48+'px) scaleX(1.16)',offset:.47});
  frames.push({transform:'translateX(0) scaleX(1)'});
  run(cap,frames,320,spring);
}
function syncMotion(){
  document.documentElement.classList.toggle('motion',moving());
  pill(false);
}
window.addEventListener('resize',()=>pill(false));
prefersStill.addEventListener?.('change',syncMotion);
document.fonts.ready.then(()=>pill(false));
syncMotion();

function rects(box){
  if(!box||!moving())return null;
  return new Map($$('img',box).map(img=>[img.dataset.project+'/'+img.dataset.shot,img.getBoundingClientRect()]));
}
function travel(from,to){
  const s=Math.min(from.width/to.width,from.height/to.height);
  return 'translate('+(from.left+from.width/2-to.left-to.width/2)+'px,'+
    (from.top+from.height/2-to.top-to.height/2)+'px) scale('+s+')';
}
function rearrange(from,box){
  const items=$$('.shot',box);
  for(const [i,node] of items.entries()){
    const img=node.querySelector('img');if(!img)continue;
    const old=from.get(img.dataset.project+'/'+img.dataset.shot),end=node.getBoundingClientRect();
    if(old&&old.width&&end.width){
      run(node,[{transform:travel(old,end)},{transform:'none'}],335,ease);
    }else{
      run(node,[{opacity:0,transform:'translateY(12px) scale(.94)'},{opacity:1,transform:'none'}],200,ease,42+i*12);
    }
  }
  $$('.album figcaption',box).forEach(el=>run(el,[{opacity:0},{opacity:1}],160,ease,80));
}
function enter(el,dx,dy=0,delay=0,ms=pageDuration){
  if(!el)return;
  run(el,[{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],ms,spring,delay);
  run(el,[{opacity:0},{opacity:1}],ms*.72,snap,delay);
}
// Outgoing content shares the same document coordinates as the new
// content. It cannot enlarge the scrollable area or cover the controls.
function depart(el,dx){
  const r=el.getBoundingClientRect();
  if(r.bottom<0||r.top>innerHeight)return;
  const layer=document.createElement('div');
  layer.className='depart';layer.inert=true;layer.setAttribute('aria-hidden','true');
  const ghost=el.cloneNode(true);
  const pos=document.body.getBoundingClientRect();
  Object.assign(ghost.style,{position:'absolute',margin:'0',left:(r.left-pos.left)+'px',top:(r.top-pos.top)+'px',
    width:r.width+'px',height:r.height+'px',maxWidth:'none',minHeight:'0',overflow:'hidden'});
  layer.append(ghost);document.body.append(layer);
  const a=ghost.animate([{opacity:Math.min(.92,Number(getComputedStyle(el).opacity)),transform:'none'},{opacity:0,transform:'translateX('+dx+'px)'}],
    {duration:158,easing:'ease-out',fill:'both'});
  const clear=()=>layer.remove();
  a.finished.then(clear,clear);
}
function render(dir=0,kind='',origin=null,scroll=null){
  const old=previous,order=['overview','byProject','byScreen'];
  const turn=kind==='turn',local=turn||kind==='type';
  const y=window.scrollY;
  if(local||scroll!==null||kind==='album')reservePosition(Math.max(y,scroll||0));
  const pager=turn?main.querySelector('.pager'):null;
  const pagerTop=pager?.getBoundingClientRect().top;
  const wasAlbum=turn&&!!main.querySelector('.album');
  const active=!!old&&moving()&&kind!=='typing';
  const changed=old&&old.mode!==mode;
  if(changed)dir=Math.sign(order.indexOf(mode)-order.indexOf(old.mode));
  if(!dir&&!changed&&old&&mode==='byProject')dir=Math.sign(current-old.current);
  const albumChange=kind==='album';
  const before=origin||(albumChange?rects(main):null);
  $$('.depart').forEach(x=>x.remove());
  if(active&&!before&&dir){
    const outgoing=changed?main:mode==='byProject'?$('.stage,.album'):$('.gallery');
    if(outgoing)depart(outgoing,-dir*48);
  }
  renderStatic(turn);
  if(scroll!==null&&Math.abs(scroll-y)>.5)restorePosition(scroll);
  else if(turn&&pager&&wasAlbum){
    // A full album may be several rows taller than a project preview.
    const delta=pager.getBoundingClientRect().top-pagerTop;
    if(Math.abs(delta)>.5)restorePosition(y+delta);
  }else if(!local&&kind!=='album'&&scroll===null)reservePosition(0);

  pill(changed);
  previous={mode,current};
  if(!active)return;
  const dx=64*dir;
  if(before&&$('.stage,.album')){
    rearrange(before,main);
    if(!albumChange){enter($('.headline'),0,12);enter($('.pager'),0,10,40)}
    return;
  }
  if($('.project')&&!changed&&dir){
    enter($('.stage,.album'),dx,0,20);
    enter($('.headline'),dx*.46,0,8);
    enter($('.project details'),0,6,30,185);
  }else if(mode==='byScreen'&&!changed&&dir){
    const gallery=main.querySelector('.gallery');
    cancel(gallery);enter(gallery,dx,0,16);
  }else{
    enter(main,dx,dir?0:10,dir?20:0);
    $$('.tile,.gallery figure',main).slice(0,6).forEach((tile,i)=>enter(tile,0,11,22+i*18,240));
  }
}

function showSheet(){
  closingSheet=false;picker.classList.remove('dismiss');
  if(!moving())return;
  cancel(picker);
  const desk=desktop.matches,ms=desk?260:325;
  picker.style.setProperty('--dim',ms*.76+'ms');
  const start=desk?'translateY(-7px) scale(.9)':'translateY(101%)';
  run(picker,[{transform:start},{transform:'none'}],ms,desk?spring:'cubic-bezier(.18,.84,.19,1)');
  if(desk)run(picker,[{opacity:0},{opacity:1}],140);
  $$('#choices button').forEach((el,i)=>enter(el,0,desk?5:14,45+Math.min(i,6)*17,195));
}
function hideSheet(){
  if(closingSheet||!picker.open)return;
  if(!moving()){picker.close();return}
  const from=getComputedStyle(picker).transform;
  cancel(picker);closingSheet=true;drag=null;
  const desk=desktop.matches,ms=desk?145:218;
  picker.style.setProperty('--dim',ms+'ms');
  picker.classList.add('dismiss');
  const anim=run(picker,[{transform:from,opacity:1},{transform:desk?'translateY(-5px) scale(.93)':'translateY(102%)',opacity:desk?0:1}],ms,out);
  anim.onfinish=()=>{picker.close();picker.style.transform='';picker.classList.remove('dismiss');closingSheet=false};
}
picker.oncancel=e=>{e.preventDefault();hideSheet()};
picker.addEventListener('pointerdown',e=>{
  if(!moving()||desktop.matches||closingSheet||e.target.closest('button')||!e.target.closest('.grip,.picker-title'))return;
  drag={id:e.pointerId,y:e.clientY,t:e.timeStamp,dy:0};
  picker.setPointerCapture(e.pointerId);
});
picker.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  drag.dy=Math.max(0,e.clientY-drag.y);
  cancel(picker);picker.style.transform='translateY('+drag.dy+'px)';
});
function settleSheet(e){
  if(!drag||drag.id!==e.pointerId)return;
  const {dy,t}=drag;drag=null;
  if(e.type!=='pointercancel'&&(dy>picker.clientHeight*.24||(dy>38&&dy/(e.timeStamp-t)>.48))){hideSheet();return}
  picker.style.transform='';
  if(dy)run(picker,[{transform:'translateY('+dy+'px)'},{transform:'none'}],250,spring);
}
picker.addEventListener('pointerup',settleSheet);
picker.addEventListener('pointercancel',settleSheet);

function fitPhoto(img){
  const r=img.getBoundingClientRect();
  if(!img.naturalWidth)return r;
  const k=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);
  const w=img.naturalWidth*k,h=img.naturalHeight*k;
  return {width:w,height:h,left:r.left+(r.width-w)/2,top:r.top+(r.height-h)/2};
}
function matchPhoto(source){
  if(!source||!$('.full img'))return null;
  const r=source.getBoundingClientRect();
  if(r.bottom<0||r.top>innerHeight||r.width<1)return null;
  const area=$('.full').getBoundingClientRect();
  const w=source.naturalWidth,h=source.naturalHeight;
  if(!w||!h)return null;
  const k=Math.min(area.width/w,area.height/h);
  return travel(fitPhoto(source),{width:w*k,height:h*k,left:area.left+(area.width-w*k)/2,top:area.top+(area.height-h*k)/2});
}
function addShade(){
  const shade=document.createElement('div');shade.className='shade';viewer.prepend(shade);return shade;
}
function showPhoto(btn){
  closingPhoto=false;
  if(!moving())return;
  const ms=310,shade=addShade(),img=$('.full img');
  run(shade,[{opacity:0},{opacity:1}],ms*.88,ease);
  const from=matchPhoto(btn.querySelector('img'));
  if(img){
    img.loading='eager';
    run(img,[{transform:from||'scale(.94)',opacity:from?1:0},{transform:'none',opacity:1}],ms,ease);
  }
  enter($('.viewbar'),0,-10,55,ms*.72);enter($('.switcher'),0,10,55,ms*.72);
}
function hidePhoto(){
  if(!viewer.open||closingPhoto)return;
  if(!moving()||!pop){viewer.close();return}
  closingPhoto=true;
  const ms=248,img=$('.full img'),shade=$('.shade');
  const target=main.querySelector('[data-zoom="'+pop.id+','+pop.s+'"] img');
  if(img){
    const to=matchPhoto(target),from=getComputedStyle(img).transform;cancel(img);
    run(img,[{transform:from,opacity:1},{transform:to||'scale(.94)',opacity:to?1:0}],ms,ease);
  }
  for(const el of $$('.viewbar,.switcher',viewer)){
    cancel(el);run(el,[{opacity:1},{opacity:0,offset:.55},{opacity:0}],ms);
  }
  if(!shade){viewer.close();closingPhoto=false;return}
  const start=getComputedStyle(shade).opacity;cancel(shade);
  const a=run(shade,[{opacity:start},{opacity:0}],ms,'ease-in-out');
  a.onfinish=()=>{viewer.close();closingPhoto=false};
}
viewer.oncancel=e=>{e.preventDefault();hidePhoto()};
function slideImage(dir){
  if(!moving()){drawZoom();return}
  const prev=$('.full img');
  drawZoom();addShade();
  const layer=$('.full'),distance=Math.min(innerWidth*.34,240)*dir,ms=pageDuration;
  if(prev){
    cancel(prev);prev.style.cssText='position:absolute;inset:0;pointer-events:none';prev.setAttribute('aria-hidden','true');layer.append(prev);
    const a=run(prev,[{transform:'none',opacity:1},{transform:'translateX('+(-distance)+'px)',opacity:0}],ms*.7,'ease-out');
    a.effect.updateTiming({fill:'both'});
    a.onfinish=a.oncancel=()=>prev.remove();
  }
  enter(layer.firstElementChild,distance,0,12,ms);
}
function toggleSearch(open){
  const input=$('#filter'),bar=$('.catalog-bar');
  const y=bar.getBoundingClientRect().top;
  input.hidden=!open;
  if(!moving())return;
  const delta=y-bar.getBoundingClientRect().top;
  [bar,main,$('#backup')].forEach(el=>{
    if(el.hidden)return;
    cancel(el);
    run(el,[{transform:'translateY('+delta+'px)'},{transform:'none'}],open?pageDuration:180,ease);
  });
  if(open)enter(input,0,-10,25,200);
}

async function init(){
  try {
    main.innerHTML='<p class="status">正在打开图鉴…</p>';
    const response=window.DESIGN_HUB_PREVIEW?null:await fetch('./data/projects.json',{cache:'no-cache'});
    if(response&&!response.ok)throw Error(response.status);
    projects=Catalog.validate(window.DESIGN_HUB_PREVIEW??await response.json());
    $('.catalog-bar').hidden=false;
    render();
  }catch(error){
    console.error(error);
    main.innerHTML='<p class="status">未能加载项目清单，请检查网络。</p><button class="primary" id="retry">重新加载</button>';
    $('#retry').onclick=init;
  }
}
init();
