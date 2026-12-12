import {posts} from '../../posts.js';
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export async function GET({site}){
 const items=await Promise.all(posts.map(async p=>{
  const url=escape(new URL(p.url,site).href);
  return '<entry><id>'+url+'</id><title>'+escape(p.title)+'</title><link href="'+url+'"/><updated>'+p.date+'T00:00:00+08:00</updated><content type="html">'+escape(await p.mod.compiledContent())+'</content></entry>';
 }));
 return new Response('<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Hexancer · 太空漫游记</title><author><name>Hexancer</name></author><id>'+site+'feed.xml</id><link href="'+site+'feed.xml" rel="self"/><link href="'+site+'"/><updated>'+new Date().toISOString()+'</updated>'+items.join('')+'</feed>');
}
