'use strict';
// Content is grouped by project. Page comparisons group *screens* by type,
// independent of array order or the number of matching entries in one project.
const Catalog = (() => {
  const text = value => typeof value === 'string' && value.trim() !== '' && value.trim() === value;
  function validate(projects) {
    if (!Array.isArray(projects) || !projects.length) throw Error('项目清单为空');
    const seen = new Set();
    projects.forEach((p, i) => {
      const key = p?.repo || '项目 ' + (i + 1);
      if (!text(p?.repo) || !/^[\w-]+\/[\w.-]+$/.test(p.repo) || /^\.{1,2}$/.test(p.repo.split('/')[1])) throw Error('仓库名无效 · '+key);
      if (seen.has(p.repo.toLowerCase())) throw Error('重复项目 · ' + key);
      seen.add(p.repo.toLowerCase());
      if (!text(p.name) || !text(p.category) || !/^[a-f0-9]{40}$/.test(p.ref)) throw Error('项目字段无效 · ' + key);
      if (!Array.isArray(p.screens) || !p.screens.length) throw Error('至少需要一张图 · ' + key);
      const paths = new Set();
      p.screens.forEach((s, j) => {
        const where = key + ' / 第 ' + (j+1) + ' 张';
        if (!text(s?.path) || s.path.split('/').some(seg => !seg || seg === '.' || seg === '..') ||
            !/\.(png|jpe?g|webp|avif)$/i.test(s.path) || paths.has(s.path)) throw Error('截图路径无效或重复 · ' + where);
        paths.add(s.path);
        if (!text(s.type) || (s.title !== undefined && !text(s.title)) ||
            (s.note !== undefined && !text(s.note))) throw Error('截图描述无效 · ' + where);
      });
    });
    return projects.map((p,id) => ({...p,id}));
  }
  const count = all => all.reduce((n,p)=>n+p.screens.length,0);
  const categories = all => [...new Set(all.map(p => p.category))];
  // Keep every category available even when a search or saved filter has no matches.
  function categoryCounts(all,matching) {
    const counts=new Map(categories(all).map(name=>[name,0]));
    for(const p of matching)counts.set(p.category,counts.get(p.category)+1);
    return counts;
  }
  const types = all => [...new Set(all.flatMap(p=>p.screens.map(s=>s.type)))];
  function entries(all, type) {
    return all.flatMap(p => p.screens.flatMap((s,i) =>
      (!type || s.type === type) ? [{id:p.id,s:i}] : []));
  }
  function filter(all, category, query, saved) {
    const term=query.trim().toLowerCase();
    return all.filter(p =>
      (!category || p.category===category) && (!saved || saved.has(p.repo)) &&
      [p.name,p.repo,p.category,...p.screens.flatMap(s=>[s.type,s.title||''])].some(t=>t.toLowerCase().includes(term)));
  }
  return {validate, count, categories, categoryCounts, types, entries, filter};
})();
if (typeof module !== 'undefined') module.exports=Catalog;
