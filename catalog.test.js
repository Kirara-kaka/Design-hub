'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('./catalog.js');
const raw=require('./data/projects.json');
const make=(name,types,category='阅读')=>({
  name,repo:'test/'+name,category,ref:'a'.repeat(40),
  screens:types.map((type,i)=>({type,path:'img/'+i+'.png'}))
});
const data=C.validate([
  make('list',['详情页','列表页','列表页','日历页'],'追番记录'),
  make('book',['列表页','详情页']),make('single',['播放页'],'音乐')
]);
test('收录清单通过校验，所有截图均可按页面类型找到',()=>{
  const all=C.validate(raw);
  const total=C.types(all).reduce((n,t)=>n+C.entries(all,t).length,0);
  assert.equal(total,C.count(all));
});
test('跨项目按真实类型分组，保留同项目的两张列表页',()=>{
  assert.deepEqual(C.entries(data,'列表页'),[{id:0,s:1},{id:0,s:2},{id:1,s:0}]);
  assert.deepEqual(C.entries(data,'详情页'),[{id:0,s:0},{id:1,s:1}]);
  assert.deepEqual(C.entries(data,'播放页'),[{id:2,s:0}]);
});
test('新分类自动出现，项目不限定为三张图',()=>{
  assert.deepEqual(C.categories(data),['追番记录','阅读','音乐']);
  for(const n of [1,2,3,6,50]){
    const all=C.validate([make('demo',Array(n).fill('新页面'),'新分类')]);
    assert.equal(C.entries(all).length,n);
    assert.deepEqual(C.types(all),['新页面']);
    assert.deepEqual(C.categories(all),['新分类']);
  }
});
test('分类、搜索和收藏取交集，过滤后保留原始项目 ID',()=>{
  const saved=new Set(['test/book']);
  assert.deepEqual(C.filter(data,'阅读','BOOk',saved),[data[1]]);
  assert.deepEqual(C.filter(data,'音乐','',saved),[]);
  assert.deepEqual(C.types(C.filter(data,'阅读','',null)),['列表页','详情页']);
  assert.deepEqual(C.filter(data,'','日历页',null),[data[0]]);
});
test('拒绝重复仓库、重复图片、空图集、路径穿越、缺失页面类别和无效版本',()=>{
  const a=make('demo',['首页']);
  assert.throws(()=>C.validate([a,{...a,repo:'TEST/Demo'}]));
  for(const screens of [[],[...a.screens,...a.screens],[{type:'首页',path:'../a.png'}],[{path:'ok.png'}]]){
    assert.throws(()=>C.validate([{...a,screens}]));
  }
  assert.throws(()=>C.validate([{...a,ref:'main'}]));
});
test('分类面板按项目数计数，保留无结果分类，忽略当前所选分类',()=>{
  const all=C.validate([...data,make('other',['列表页'],'阅读')]);
  const matches=C.filter(all,'','列表页',new Set(['test/book','test/other','test/single']));
  assert.deepEqual([...C.categoryCounts(all,matches)],[['追番记录',0],['阅读',2],['音乐',0]]);
  assert.equal(C.categoryCounts(all,all).get('追番记录'),1);
});
test('收藏备份可以往返，导入自动去重且保留暂时未收录的项目',()=>{
  const doc=JSON.parse(JSON.stringify(C.backup(['TEST/BOOK','test/list','old/hidden'])));
  const merged=C.mergeBackup(['test/single','test/book'],doc,data);
  assert.deepEqual(merged,['test/single','test/book','test/list','old/hidden']);
  assert.deepEqual(C.mergeBackup(merged,doc,data),merged);
  assert.deepEqual(C.filter(data,'','',new Set(merged)),data);
});
test('无效备份整体拒绝，不能破坏已有收藏',()=>{
  const original=['test/list'],doc=C.backup(['test/book']);
  for(const value of [null,[],{...doc,version:2},{...doc,format:'other'},{...doc,repositories:null},
    {...doc,repositories:['test/book','../a/../../b']},{...doc,repositories:['a/..']}]){
    assert.throws(()=>C.mergeBackup(original,value,data));
  }
  assert.deepEqual(original,['test/list']);
});
