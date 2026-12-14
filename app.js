'use strict';
const $ = sel => document.querySelector(sel);
const icons = {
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
const labels=['首页','播放页','设置页'];
const read=(key,def)=>{try{return JSON.parse(localStorage.getItem('dh:'+key))??def}catch{return def}};
const write=(key,value)=>{try{localStorage.setItem('dh:'+key,JSON.stringify(value));return true}catch{return false}};
const saved=new Set(read('saved',[]));
let projects=[],current=0,screen=0,compare=false,onlySaved=false,pop=null,timer;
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
function list(){
  const term=$('#query').value.trim().toLowerCase();
  return projects.filter(p=>(!onlySaved||saved.has(p.repo))&&[p.name,p.repo,p.category].join(' ').toLowerCase().includes(term));
}
function path(p,s){
  return [p.repo,p.ref,...p.paths[s].split('/').map(encodeURIComponent)].join('/');
}
function image(p,s){
  const url=p.offline?.[s]||'https://raw.githubusercontent.com/'+path(p,s);
  return '<img alt="'+html(p.name+' · '+labels[s])+'" src="'+html(url)+'" referrerpolicy="no-referrer" decoding="async">';
}
function shot(p,s){
  return '<button class="shot" data-zoom="'+p.id+','+s+'" aria-label="放大 '+html(p.name+labels[s])+'">'+image(p,s)+'</button>';
}
function mark(p){
  const active=saved.has(p.repo);
  return '<button class="mark" aria-label="'+(active?'取消收藏 ':'收藏 ')+html(p.name)+'" aria-pressed="'+active+'" data-save="'+p.id+'">'+icon('bookmark')+'</button>';
}
const pad=n=>String(n).padStart(2,'0');
const count=(i,n)=>'<span class="position"><b>'+pad(i+1)+'</b> / '+pad(n)+'</span>';
function showProject(p,all){
  const idx=all.indexOf(p);
  let dots=all.length<=7?'<div class="dots">'+all.map((a,i)=>'<button data-go="'+a.id+'" aria-label="'+html(a.name)+'" aria-current="'+(idx===i)+'"></button>').join('')+'</div>':count(idx,all.length);
  main.innerHTML=`<article class="project">
    <div class="headline"><div><h1 aria-live="polite">${html(p.name)}</h1>
    <div class="meta">${html(p.category)}<span>Android</span><a href="https://github.com/${p.repo}" target="_blank" rel="noopener">GitHub ${icon('up',15)}</a></div></div>
    <div class="actions">${mark(p)}</div></div>
    <div class="stage">${labels.map((_,s)=>shot(p,s)).join('')}</div>
    <div class="pager">${all.length<2?count(0,1):`<button data-step="-1" aria-label="上一个项目" class="round">${icon('left')}</button>${dots}<button data-step="1" aria-label="下一个项目" class="round next">${icon('right')}</button>`}</div>
    <details><summary>设计观察 ${icon('down',18)}</summary>${p.notes.map((note,i)=>'<p><b>'+labels[i]+'</b>'+html(note)+'</p>').join('')}</details>
  </article>`;
}
function showGallery(all){
  main.innerHTML='<div class="categories">'+labels.map((l,i)=>'<button data-screen="'+i+'" aria-pressed="'+(i===screen)+'">'+l+'</button>').join('')+'</div><div class="gallery">'+
  all.map(p=>'<figure>'+shot(p,screen)+'<figcaption class="caption"><button class="open" data-go="'+p.id+'">'+html(p.name)+'</button>'+mark(p)+'</figcaption></figure>').join('')+'</div>';
}
function render(){
  $('#byProject').setAttribute('aria-pressed',!compare);
  $('#byScreen').setAttribute('aria-pressed',compare);
  $('#saved').setAttribute('aria-pressed',onlySaved);
  const all=list();
  if(!all.length){
    main.innerHTML='<p class="status">'+($('#query').value.trim()?'没有匹配的项目':'收藏的项目会出现在这里')+'</p><button class="primary" data-reset>查看全部项目</button>';
    return;
  }
  const p=all.find(a=>a.id===current)||all[0];current=p.id;
  if(compare)showGallery(all);else showProject(p,all);
}
function step(delta){
  const all=list();if(!all.length)return;
  if(pop){
    if(compare){
      const idx=all.findIndex(p=>p.id===pop.id);
      pop.id=all[(idx+delta+all.length)%all.length].id;
    }else pop.s=(pop.s+delta+labels.length)%labels.length;
    drawZoom();return;
  }
  if(compare)screen=(screen+delta+labels.length)%labels.length;
  else current=all[(all.findIndex(p=>p.id===current)+delta+all.length)%all.length].id;
  render();
}
function drawZoom(){
  const {id,s}=pop,p=projects[id];
  const title=compare?labels[s]:p.name, caption=compare?p.name:labels[s];
  const url='https://github.com/'+p.repo+'/blob/'+p.ref+'/'+p.paths[s].split('/').map(encodeURIComponent).join('/');
  viewer.innerHTML=`<div class="viewbar"><button class="round" data-close aria-label="关闭">${icon('close')}</button><h2>${html(title)}</h2>
    <a href="${url}" target="_blank" rel="noopener" aria-label="查看截图来源">${icon('up')}</a></div>
    <div class="full">${image(p,s)}</div>
    <div class="switcher"><button class="round" data-step="-1" aria-label="上一张">${icon('left')}</button><span aria-live="polite">${html(caption)}</span><button class="round" data-step="1" aria-label="下一张">${icon('right')}</button></div>`;
}
viewer.onclose=()=>pop=null;
function reset(){
  onlySaved=false;compare=false;current=0;screen=0;$('#filter').hidden=true;$('#query').value='';render();
}
$('#home').onclick=reset;
$('#saved').onclick=()=>{onlySaved=!onlySaved;render()};
$('#byProject').onclick=()=>{compare=false;render()};
$('#byScreen').onclick=()=>{compare=true;render()};
$('#search').onclick=()=>{
  if(!$('#filter').hidden){$('#dismiss').click();return}
  $('#filter').hidden=false;$('#query').focus();
};
$('#query').oninput=render;
$('#dismiss').onclick=()=>{$('#query').value='';$('#filter').hidden=true;render();$('#search').focus()};
document.addEventListener('error',e=>{
  if(e.target.tagName!=='IMG')return;
  const span=document.createElement('span');span.className='missing';
  span.textContent=e.target.alt+' · 图片加载失败，请从来源查看';e.target.replaceWith(span);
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
  if(e.target.tagName==='INPUT'){if(e.key==='Escape')$('#dismiss').click();return}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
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
  if('go'in d){current=+d.go;compare=false;render();window.scrollTo(0,0)}
  if('screen'in d){screen=+d.screen;render()}
  if('save'in d){
    const repo=projects[+d.save].repo,on=!saved.has(repo);
    if(on)saved.add(repo);else saved.delete(repo);
    const persisted=write('saved',[...saved]);
    notify(!persisted?'仅在本次浏览中生效':on?'已收藏到此浏览器':'已取消收藏');
    if(onlySaved)render();else b.replaceWith(makeMark(projects[+d.save]));
  }
});
function makeMark(p){
  const wrapper=document.createElement('div');wrapper.innerHTML=mark(p);return wrapper.firstElementChild;
}
async function init(){
  try {
    const data=window.DESIGN_HUB_PREVIEW??await fetch('./data/projects.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
    projects=data.map((p,id)=>{
      if(!/^[\w.-]+\/[\w.-]+$/.test(p.repo)||! /^[a-f0-9]{40}$/.test(p.ref)||p.paths.length!==3||p.notes.length!==3)throw Error('invalid project');
      return {...p,id};
    });
    render();
  }catch{
    main.innerHTML='<p class="status">未能加载项目数据，请刷新页面重试。</p>';
  }
}
init();
