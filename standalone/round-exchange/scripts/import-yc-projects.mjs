// Run with Node: node scripts/import-yc-projects.mjs <candidate-file.json> <output.sql>
import fs from 'node:fs';
import {inspect} from '../src/discovery.mjs';
const [input,output]=process.argv.slice(2);
const eligible=JSON.parse(fs.readFileSync(input)).filter(p=>p.status==='Active'&&p.website&&/\bagent(?:ic|s)?\b/i.test([p.one_liner,p.long_description].join(" "))).sort((a,b)=>b.launched_at-a.launched_at);
const projects=new Map();
let pos=0;
async function work(){
 while(pos<eligible.length){
  const company=eligible[pos++];
  try{
   const url=new URL(company.website);url.protocol='https:';
   const p=await inspect(url);
   if(!p||p.domain!==url.hostname.replace(/^www\./,'')||!p.name||!p.description)continue;
   const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
   if(![p.name,p.description,p.domain].some(v=>norm(v).includes(norm(company.name))))continue;
   projects.set(p.domain,{...p,name:company.name});
  }catch{/* Unavailable official sites are excluded from this batch. */}
 }
}
await Promise.all(Array.from({length:24},work));
const stamp=new Date().toISOString(),quote=v=>v==null?'NULL':"'"+v.replaceAll("'","''")+"'";
fs.writeFileSync(output,[...projects.values()].map(p=>'INSERT OR IGNORE INTO discovery_projects(domain,name,category,description,url,added_at,founder,founder_source) VALUES('+[p.domain,p.name,p.category,p.description,p.url,stamp,p.founder,p.founder?p.url:null].map(quote).join(',')+');').join('\n'));
console.log(JSON.stringify({examined:eligible.length,verified:projects.size,stamp,sample:[...projects.keys()].slice(0,8)}));
