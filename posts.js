const modules = import.meta.glob('./_posts/**/*.md', {eager:true});
const list = v => Array.isArray(v) ? v : v ? [v] : [];
export const posts = Object.entries(modules).flatMap(([path, mod])=>{
  const data=mod.frontmatter;
  if(data.draft || data.published === false) return [];
  const [,date,slug]=path.match(/\/(\d{4}-\d\d-\d\d)-(.+)\.md$/) || [];
  if(!date || !data.title) throw Error('Check date and title: '+path);
  if(date > new Date(Date.now()+28800000).toISOString().slice(0,10)) return [];
  const theme=data.topic??list(data.categories)[0]??'未分类';
  if(typeof theme!=='string'||!theme.trim())throw Error('Expected one topic: '+path);
  const topic=theme.trim().normalize('NFC');
  const tags=[...new Set(list(data.tags).map(t=>String(t).trim().normalize('NFC')).filter(t=>t&&t!==topic))];
  return [{...data,topic,slug,date,url:'/posts/'+slug+'/',tags,categories:[topic],
    description:data.description || mod.rawContent().trim().slice(0,90),mod}];
}).sort((a,b)=>b.date.localeCompare(a.date)||a.slug.localeCompare(b.slug));
if(new Set(posts.map(p=>p.slug)).size!==posts.length) throw Error('Duplicate post slug');

// Assign addresses in publishing order, so appending a note keeps earlier locations.
const rooms=[];
for(const p of posts.slice().reverse()){
 let sector=rooms.findIndex(r=>r.name===p.topic && r.size<16);
 if(sector<0)sector=rooms.push({name:p.topic,size:0})-1;
 const k=rooms[sector].size++;
 p.sector=sector;
 p.pos=String.fromCharCode(65+(sector%3)*4+k%4)+(Math.floor(sector/3)*4+Math.floor(k/4)+1);
}
export const atlas=posts.map(p=>{
 const md=p.mod.rawContent();
 const refs=[...md.matchAll(/\]\((?:https:\/\/hexancer\.github\.io)?(\/posts\/[^\s/)#?]+)\/?/g)].map(m=>m[1]+'/');
 return {topic:p.topic,tags:p.tags,sector:p.sector,pos:p.pos,url:p.url,title:p.title,
   excerpt:p.description,date:p.date.replaceAll('-','.'),refs};
});
