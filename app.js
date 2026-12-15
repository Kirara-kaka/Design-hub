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
function showProject(p,all){
  const idx=all.indexOf(p),n=p.screens.length;
  const dots=all.length<=7?'<div class="dots">'+all.map((a,i)=>'<button data-go="'+a.id+'" aria-label="'+html(a.name)+'" aria-current="'+(idx===i)+'"></button>').join('')+'</div>':count(idx,all.length);
  const photos=album
    ? '<div class="album">'+p.screens.map((s,i)=>'<figure>'+shot(p,i)+'<figcaption>'+html(titleOf(s))+'</figcaption></figure>').join('')+'</div>'
    : '<div class="stage size'+Math.min(3,n)+'">'+p.screens.slice(0,3).map((_,i)=>shot(p,i)).join('')+'</div>';
  const notes=p.screens.map(s=>s.note?'<p><b>'+html(titleOf(s))+'</b>'+html(s.note)+'</p>':'').join('');
  main.innerHTML=`<article class="project">
    <div class="headline"><div><h1 aria-live="polite">${html(p.name)}</h1>
    <div class="meta">${html(p.category)}<span>Android</span><a href="https://github.com/${p.repo}" target="_blank" rel="noopener">GitHub ${icon('up',15)}</a></div></div>
    <div class="actions">${n>3?`<button class="album-toggle" data-album aria-expanded="${album}">${icon(album?'layers':'grid',15)}${album?'收起':'全部 '+n+' 张'}</button>`:''}${mark(p)}</div></div>
    ${photos}
    <div class="pager">${all.length<2?count(0,1):`<button data-step="-1" aria-label="上一个项目" class="round">${icon('left')}</button>${dots}<button data-step="1" aria-label="下一个项目" class="round next">${icon('right')}</button>`}</div>
    ${notes?`<details><summary>设计观察 ${icon('down',18)}</summary>${notes}</details>`:''}
  </article>`;
}
function showGallery(all,types){
  const group=Catalog.entries(all,screen);
  main.innerHTML='<div class="categories" aria-label="页面类型">'+types.map((l,i)=>'<button data-screen="'+i+'" aria-pressed="'+(l===screen)+'">'+html(l)+'<small>'+Catalog.entries(all,l).length+'</small></button>').join('')+'</div><div class="gallery">'+
    group.map(({id,s})=>{
      const p=projects[id],item=p.screens[s];
      return '<figure>'+shot(p,s)+'<figcaption class="caption"><button class="open" data-go="'+id+'"><span>'+html(p.name)+(item.title?'<small>'+html(item.title)+'</small>':'')+'</span></button>'+mark(p)+'</figcaption></figure>';
    }).join('')+'</div>';
  const strip=$('.categories'),active=strip.querySelector('[aria-pressed=true]');
  strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2;
}
function render(){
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
  else showProject(p,all);
}
function sequence(){
  return mode==='byScreen'?Catalog.entries(list(),screen):Catalog.entries([projects[current]]);
}
function step(delta){
  const all=list();if(!all.length)return;
  if(pop){
    const slides=sequence(),idx=slides.findIndex(o=>o.id===pop.id&&o.s===pop.s);
    pop=slides[(idx+delta+slides.length)%slides.length];
    drawZoom();return;
  }
  if(mode==='byScreen'){
    const types=Catalog.types(all);
    screen=types[(types.indexOf(screen)+delta+types.length)%types.length];
  }else{
    current=all[(all.findIndex(p=>p.id===current)+delta+all.length)%all.length].id;
    album=false;
  }
  render();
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
viewer.onclose=()=>pop=null;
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
};
window.addEventListener('resize',()=>{if(picker.open)positionPicker()});
picker.onclose=()=>category.setAttribute('aria-expanded','false');
picker.onclick=e=>{if(e.target===picker)picker.close()};
$('#closePicker').onclick=()=>picker.close();
choices.onclick=e=>{
  const choice=e.target.closest('button');if(!choice)return;
  picker.close();
  if(category.value===choice.value)return;
  category.value=choice.value;album=false;overviewY=0;render();
};
choices.onkeydown=e=>{
  const buttons=[...choices.children],i=buttons.indexOf(e.target),n=buttons.length;
  const moves={ArrowUp:(i+n-1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1};
  if(Object.hasOwn(moves,e.key)){e.preventDefault();buttons[moves[e.key]].focus()}
};
$('#home').onclick=()=>{mode='byProject';reset()};
$('#saved').onclick=()=>{onlySaved=!onlySaved;overviewY=0;render()};
// Remember the previous gallery for the browser / Android Back action.
function openProject(id){
  if(mode!=='byProject'){
    try{
      history.replaceState({view:mode,y:window.scrollY,screen},'');
      history.pushState({view:'byProject',repo:projects[id].repo},'');
    }catch{} // Some local file viewers do not support history.
  }
  current=id;album=false;changeMode('byProject');$('#byProject').focus({preventScroll:true});
}
window.addEventListener('popstate',e=>{
  const state=e.state;
  if(!state||!['overview','byScreen','byProject'].includes(state.view))return;
  if(viewer.open)viewer.close();
  if(picker.open)picker.close();
  const p=projects.find(p=>p.repo===state.repo);
  if(p)current=p.id;
  if(state.screen)screen=state.screen;
  album=false;mode=state.view;render();
  window.scrollTo(0,state.y||0);
});
function changeMode(next){
  if(mode==='overview')overviewY=window.scrollY;
  mode=next;
  render();
  window.scrollTo(0,next==='overview'?overviewY:0);
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>changeMode(b.id));
$('#search').onclick=()=>{
  if(!$('#filter').hidden){$('#dismiss').click();return}
  $('#filter').hidden=false;$('#query').focus();
};
$('#query').oninput=()=>{overviewY=0;render()};
$('#dismiss').onclick=()=>{overviewY=0;$('#query').value='';$('#filter').hidden=true;render();$('#search').focus()};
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
  if(picker.open)return;
  if(e.target.tagName==='INPUT'){if(e.key==='Escape')$('#dismiss').click();return}
  if(mode!=='overview'&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if('reset'in d)reset();
  if('close'in d)viewer.close();
  if('zoom'in d&&performance.now()>stopTap){
    const [id,s]=d.zoom.split(',').map(Number);pop={id,s};drawZoom();viewer.showModal();
  }
  if('step'in d)step(+d.step);
  if('go'in d)openProject(+d.go);
  if('album'in d){album=!album;render()}
  if('screen'in d){screen=Catalog.types(list())[+d.screen];render()}
  if('save'in d){
    const repo=projects[+d.save].repo,on=!saved.has(repo);
    if(on)saved.add(repo);else saved.delete(repo);
    const persisted=write('saved',[...saved]);
    $('#backupStatus').hidden=true;
    notify(!persisted?'仅在本次浏览中生效':on?'已收藏到此浏览器':'已取消收藏');
    if(onlySaved)render();else document.querySelectorAll('[data-save="'+d.save+'"]').forEach(el=>el.replaceWith(makeMark(projects[+d.save])));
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
