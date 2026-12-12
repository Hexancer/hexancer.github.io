const modules = import.meta.glob('./_posts/**/*.md', {eager:true});
const list = v => Array.isArray(v) ? v : v ? [v] : [];
export const posts = Object.entries(modules).flatMap(([path, mod])=>{
  const data=mod.frontmatter;
  if(data.draft || data.published === false) return [];
  const [,date,slug]=path.match(/\/(\d{4}-\d\d-\d\d)-(.+)\.md$/) || [];
  if(!date || !data.title) throw Error('Check date and title: '+path);
  if(date > new Date(Date.now()+28800000).toISOString().slice(0,10)) return [];
  return [{...data,slug,date,url:'/posts/'+slug+'/',tags:list(data.tags),categories:list(data.categories),
    description:data.description || mod.rawContent().trim().slice(0,90),mod}];
}).sort((a,b)=>b.date.localeCompare(a.date)||a.slug.localeCompare(b.slug));
if(new Set(posts.map(p=>p.slug)).size!==posts.length) throw Error('Duplicate post slug');
