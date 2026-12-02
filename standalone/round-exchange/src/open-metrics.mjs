const usdSources=[
  ['moltsets.com','MoltSets','Agent infrastructure','B2B search and enrichment data for AI workflows.','https://moltsets.com/','https://moltsets.baremetrics.com/stats/mrr'],
  ['userscom.com','Userscom','AI customer support','Shared customer inbox with AI ticketing and reply assistance.','https://www.userscom.com/','https://www.userscom.com/open'],
  ['localrank.so','LocalRank','AI search visibility','Local search and LLM citation tracking for businesses.','https://localrank.so/','https://localrank.so/open/']
];
const day=d=>d.toISOString().slice(0,10);
function monthEnd(now,offset){return day(new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+offset,0)))}
const valid=n=>Number.isFinite(n)&&n>=0;
async function read(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Dashboard HTTP '+r.status);
 return r.text();
}
export async function dashboardRows(now=new Date()){
 const prior=monthEnd(now,-1),last=monthEnd(now,0),today=day(now);
 return Promise.allSettled(usdSources.map(async([domain,name,category,description,url,source])=>{
  let amount,date=today,period=null,base,end;
  if(domain==='moltsets.com'){
   const range='?end_date='+today+'&start_date='+prior;
   const html=await read(source+'/chart'+range);
   const raw=html.match(/data-metric-chart-data-value="([^"]+)"/)?.[1];
   const chart=JSON.parse(raw.replaceAll('&quot;','"').replaceAll('&amp;','&'));
   const at=d=>chart.values[chart.dates.indexOf(d)];amount=at(today);base=at(prior);end=at(last);source+=range;
  }else if(domain==='userscom.com'){
   const html=(await read(source)).replaceAll('\\"','"');
   const data=JSON.parse(html.match(/"snapshot":(\{[^}]+\})/)[1]);
   date=html.match(/"updated_at":"(\d{4}-\d\d-\d\d)T[^"]+","snapshot"/)[1];amount=data.mrr;
   const series=JSON.parse(html.match(/"mrr_by_month":(\[[^\]]+\])/)[1]);
   const at=d=>series.find(row=>row.month===d.slice(0,7))?.mrr;
   if(date>last){base=at(prior);end=at(last)}
  }else{
   const html=(await read(source)).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
   const field=html.match(/Active Subscriptions [\d,]+ MRR \$([\d,.]+) ARR \$([\d,.]+)/);
   if(!field)throw Error('Missing MRR');
   amount=Number(field[1].replaceAll(',',''));
   if(Math.abs(amount*12-Number(field[2].replaceAll(',','')))>1)throw Error('Currency check failed');
  }
  if(!valid(amount))throw Error('Missing MRR');
  let growth=null;
  if(valid(base)&&base>0&&valid(end)){
   growth=Math.round((end/base-1)*10000)/100;
   period=prior+' → '+last+' · $'+base.toLocaleString('en-US')+' → $'+end.toLocaleString('en-US')+(domain==='userscom.com'?' · estimated by publisher':'');
  }
  return [domain,name,category,description,url,now.toISOString(),amount,growth,source,date,period];
 }));
}
export const writeMetric='INSERT INTO discovery_projects(domain,name,category,description,url,added_at,mrr,growth,metric_source,metric_date,growth_period) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(domain) DO UPDATE SET mrr=excluded.mrr,growth=excluded.growth,metric_source=excluded.metric_source,metric_date=excluded.metric_date,growth_period=excluded.growth_period WHERE discovery_projects.metric_date IS NULL OR excluded.metric_date>=discovery_projects.metric_date';
export async function syncOpenMetrics(db){
 const results=await dashboardRows();
 for(const r of results){if(r.status==='fulfilled')await db.prepare(writeMetric).bind(...r.value).run();else console.error('Dashboard refresh:',r.reason.message)}
}
