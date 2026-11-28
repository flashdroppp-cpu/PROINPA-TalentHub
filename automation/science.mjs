import { doi, validOrcid } from '../domain.mjs';
import { lookupDoi } from '../crossref.mjs';

export function scientificConfig(env=process.env){
 return {orcid:env.TALENT_ORCID==='1'&&!!env.TALENT_ORCID_TOKEN,openalex:env.TALENT_OPENALEX==='1',crossref:env.TALENT_CROSSREF==='1'};
}
const identifier=value=>String(value||'').split('/').filter(Boolean).at(-1)?.toUpperCase()||'';
const source=(key,label,externalId,url)=>({key,label,externalId,url,evidence:''});
const work=(record,claim,origin)=>({kind:'publications',record,claim,source:origin});
const validDoi=value=>/^10\.\d{4,9}\/\S{1,240}$/.test(value);
export async function scientificBundle(key,p,{env=process.env,request=fetch}={}){
 const bundle={identities:[],works:[],errors:[]};
 const authorized=p.identityConfirmed===true&&validOrcid(p.orcid)&&p.identitySource!=='scientific';
 const get=async(url,headers={})=>{
  const response=await request(url,{signal:AbortSignal.timeout(10000),redirect:'error',headers:{Accept:'application/json',...headers}});
  if(!response.ok)throw Error('Respuesta HTTP '+response.status);
  return response.json();
 };
 const guarded=async fn=>{try{await fn();}catch(error){bundle.errors.push(key+' · '+(/^Respuesta HTTP \d+$/.test(error.message)?error.message:'No se pudo completar la consulta'));}};
 if(key==='orcid')await guarded(async()=>{
   const base='https://pub.orcid.org/v3.0', headers={Authorization:'Bearer '+env.TALENT_ORCID_TOKEN,'Accept':'application/vnd.orcid+json'};
   if(!authorized){
     const parts=p.name.trim().split(/\s+/), quote=s=>String(s||'').replace(/[^\p{L}\p{M}\s-]/gu,'').trim();
     const given=quote(parts[0]), family=quote(parts.slice(1).join(' '));
     if(!given||!family)return;
     const query=new URLSearchParams({q:'given-names:"'+given+'" AND family-name:"'+family+'"',rows:'10'});
     const data=await get(base+'/expanded-search/?'+query,headers);
     for(const x of data['expanded-result']||[]){
       const orcid=identifier(x['orcid-id']);if(!validOrcid(orcid))continue;
       const claim={name:[x['given-names'],x['family-names']].filter(Boolean).join(' '),affiliations:Array.isArray(x['institution-name'])?x['institution-name']:[],orcid};
       bundle.identities.push({orcid,claim,source:source('orcid','ORCID',orcid,'https://orcid.org/'+orcid)});
     }
     return;
   }
   const data=await get(base+'/'+p.orcid+'/works',headers);
   for(const group of (data.group||[]).slice(0,25)){
     const x=group['work-summary']?.[0];if(!x)continue;
     const title=x.title?.title?.value;if(!title)continue;
     const ids=x['external-ids']?.['external-id']||[];
     const value=doi(ids.find(y=>y['external-id-type']==='doi')?.['external-id-value']);
     bundle.works.push(work({title,doi:value,year:x['publication-date']?.year?.value,journal:x['journal-title']?.value,link:validDoi(value)?'https://doi.org/'+value:x.url?.value},{name:p.name,orcid:p.orcid},source('orcid','ORCID',p.orcid+'/'+x['put-code'],'https://orcid.org/'+p.orcid)));
   }
 });
 if(key==='openalex')await guarded(async()=>{
   const keyParam=env.OPENALEX_API_KEY?{api_key:env.OPENALEX_API_KEY}:{};
   const open=(path,params)=>get('https://api.openalex.org/'+path+'?'+new URLSearchParams({...params,...keyParam}));
   const authors=await open('authors',authorized?{filter:'orcid:https://orcid.org/'+p.orcid,per_page:'5'}:{search:p.name,per_page:'10'});
   for(const a of authors.results||[]){
     const orcid=identifier(a.orcid);if(!validOrcid(orcid))continue;
     const id=identifier(a.id);
     const claim={name:a.display_name,affiliations:(a.affiliations||[]).map(x=>x.institution?.display_name).filter(Boolean),orcid};
     if(!authorized){bundle.identities.push({orcid,claim,source:source('openalex','OpenAlex',id,'https://openalex.org/'+id)});continue;}
     if(orcid!==p.orcid||!/^A\d+$/.test(id))continue;
     const data=await open('works',{filter:'authorships.author.id:'+id,per_page:'25',sort:'publication_date:desc'});
     for(const row of data.results||[]){
       const id=identifier(row.id);if(!/^W\d+$/.test(id)||!row.title)continue;
       const authors=(row.authorships||[]).map(x=>x.author?.display_name).filter(Boolean);
       const origin=source('openalex','OpenAlex',id,'https://openalex.org/'+id);
       origin.evidence=(row.topics||[]).slice(0,3).map(x=>x.display_name).filter(Boolean).join(' · ').slice(0,320);
       bundle.works.push(work({title:row.title,doi:doi(row.doi),year:row.publication_year,authors:authors.join(', '),journal:row.primary_location?.source?.display_name,link:row.doi||origin.url},{name:p.name,orcid:p.orcid},origin));
     }
   }
 });
 if(key==='crossref')for(const value of [...new Set(p.records.publications.map(r=>doi(r.doi)))].filter(validDoi).filter(v=>!v.startsWith('10.99999/ficticio-')).slice(0,10)){
   await guarded(async()=>{
     const record=await lookupDoi(value,env.TALENT_CROSSREF_CONTACT,request);
     if(record.title)bundle.works.push(work(record,{name:p.name},source('crossref','Crossref',value,'https://doi.org/'+value)));
   });
 }
 return bundle;
}