import {posts} from '../../posts.js';
export function GET(){
 return Response.json(Object.fromEntries(posts.map(p=>[p.url,p.mod.rawContent()])));
}
