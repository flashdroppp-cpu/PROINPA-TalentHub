import { readFileSync } from 'node:fs';
const api='https://agrovoc.fao.org/browse/rest/v1';
const allowed=/^https?:\/\/aims\.fao\.org\/aos\/agrovoc\/(?:c_|xl_)[a-z\d_-]+$/i;
const list=x=>Array.isArray(x)?x:x?[x]:[];
const labels=x=>list(x).filter(v=>['es','en','fr','ar','zh','ru'].includes(v?.lang)&&typeof v.value==='string').map(v=>({lang:v.lang,value:v.value}));
export function parseConcept(uri,payload){
 const entry=list(payload.graph||payload['@graph']).find(n=>n.uri===uri);
 if(!entry||!allowed.test(uri))throw Error('AGROVOC no devolvió el concepto seleccionado.');
 const relations=type=>[...new Set(list(entry[type]).map(x=>x.uri).filter(x=>allowed.test(x)))];
 return {uri,prefLabel:labels(entry.prefLabel),altLabel:labels(entry.altLabel),broader:relations('broader'),narrower:relations('narrower'),related:relations('related')};
}
export const snapshot=JSON.parse(readFileSync(new URL('./agrovoc-snapshot.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
export const agrovocTerms=['Hongos','Fungi','Fitopatología','Papa','Agricultura sostenible','Control biológico','Gestión ambiental','Microbiología','Ciencias del suelo','Edafología'];
export async function fetchAgrovoc(term,request=fetch){
 if(!agrovocTerms.includes(term))throw Error('Selecciona un término institucional de AGROVOC.');
 const lang=term==='Fungi'?'en':'es';
 const get=async(path,params)=>{
  const response=await request(api+path+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(7500),redirect:'error',headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('AGROVOC respondió con HTTP '+response.status);
  return response.json();
 };
 const search=await get('/search',{vocab:'agrovoc',lang,query:term});
 const hit=list(search.results).find(x=>allowed.test(x.uri));
 if(!hit)return {term,concept:null,checkedAt:new Date().toISOString()};
 const data=await get('/agrovoc/data',{uri:hit.uri,format:'application/ld+json'});
 return {term,concept:parseConcept(hit.uri,data),checkedAt:new Date().toISOString()};
}
export function agrovocCache(db){
 return Object.values({...Object.fromEntries(snapshot.map(x=>[x.term,x])),...db.taxonomy?.agrovoc});
}