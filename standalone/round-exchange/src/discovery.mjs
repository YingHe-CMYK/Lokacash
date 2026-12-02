const feed = 'https://trustmrr.com/api/ai/discovery';
const zone = 'Asia/Shanghai';
export const localDay = time => new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));

function publicSite(input) {
  const url = new URL(input);
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname) ||
      /(?:^|\.)(?:localhost|local|internal|test|example|nip\.io|sslip\.io|trustmrr\.com|linktr\.ee)$/i.test(url.hostname)) throw Error('Unsupported site');
  return url;
}
function identity(url) {
  if (url.hostname === 'apps.apple.com') return url.pathname.match(/id(\d+)\/?$/)?.[0]?.replace('/','');
  if (['play.google.com','github.com','notion.so'].includes(url.hostname)) return null;
  return url.hostname.replace(/^www\./,'');
}
function clean(s) {
  return (s||'').replace(/<[^>]*>/g,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/\s+/g,' ').trim();
}
async function inspect(input) {
  let url=publicSite(input);
  for(let redirect=0;redirect<4;redirect++){
    const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{Accept:'text/html'}});
    if(response.status>=300 && response.status<400){await response.body?.cancel();url=publicSite(new URL(response.headers.get('location'),url));continue}
    if(!response.ok || !response.headers.get('content-type')?.includes('text/html')){await response.body?.cancel();return}
    const reader=response.body.getReader(), decoder=new TextDecoder();let html='',size=0;
    try{while(size<180000 && !/<\/head>/i.test(html)){const {done,value}=await reader.read();if(done)break;size+=value.length;html+=decoder.decode(value,{stream:true})}}finally{await reader.cancel()}
    const meta={};
    for(const [tag] of html.matchAll(/<meta\b[^>]*>/gi)){
      const attrs=Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map(m=>[m[1].toLowerCase(),clean(m[3])]));
      if(attrs.content)meta[attrs.property||attrs.name]=attrs.content;
    }
    const title=clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
    const description=meta.description||meta['og:description']||'';
    const evidence=title+' '+description;
    if(!/\b(?:AI|LLMs?|artificial intelligence|machine learning|agentic|AI[- ]agents?)\b/i.test(evidence) || !description) return;
    const domain=identity(url);if(!domain)return;
    const name=meta['og:site_name']||meta['application-name']||title.split(/\s+[|–—-]\s+/)[0]||domain;
    url.hash='';url.search='';
    return {domain,name:name.slice(0,100),category:/\bagent(?:s|ic)?\b/i.test(evidence)?'AI agents':'AI products',description:description.split(/\s+/).slice(0,24).join(' ')+(description.split(/\s+/).length>24?'…':''),url:url.href};
  }
}
export async function syncDiscovery(db){
  const response=await fetch(feed,{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Discovery source HTTP '+response.status);
  const rows=(await response.json()).recentlyAddedStartups;
  if(!Array.isArray(rows)||!rows.length)throw Error('Invalid source response');
  const links=[...new Set(rows.filter(r=>r.website&&!r.stealthMode).map(r=>r.website))];
  const stamp=new Date().toISOString();let failures=0;const writes=[];
  for(let i=0;i<links.length;i+=4){
    for(const result of await Promise.allSettled(links.slice(i,i+4).map(inspect))){
      if(result.status==='rejected'){failures++;continue}
      const p=result.value;if(!p)continue;
      writes.push(db.prepare('INSERT INTO discovery_projects(domain,name,category,description,url,added_at) VALUES(?,?,?,?,?,?) ON CONFLICT(domain) DO NOTHING').bind(p.domain,p.name,p.category,p.description,p.url,stamp));
    }
  }
  if(failures===links.length && links.length)throw Error('Official websites unavailable');
  writes.push(db.prepare('INSERT INTO discovery_checks(checked_at,candidates,errors) VALUES(?,?,?)').bind(stamp,links.length,failures));
  await db.batch(writes);
}
export async function discoveryResponse(db){
  const [projects,checks]=await db.batch([db.prepare('SELECT name,category,description,url,added_at FROM discovery_projects ORDER BY added_at DESC,name COLLATE NOCASE'),db.prepare('SELECT * FROM discovery_checks ORDER BY checked_at DESC LIMIT 1')]);
  return Response.json({projects:projects.results,today:localDay(Date.now()),lastCheck:checks.results[0]?.checked_at||null},{headers:{'Cache-Control':'no-store'}});
}
