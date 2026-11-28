import { norm } from '../domain.mjs';
import { available } from './credentials.mjs';
import { agrovocCache } from './agrovoc.mjs';
const key=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim();
const outline=[
 ['Ciencias agrícolas',['Producción agrícola','Agricultura sostenible','Papa','Mejoramiento genético','Gestión de semillas']],
 ['Medio ambiente',['Ingeniería ambiental','Gestión ambiental','Agroecología','Conservación de suelo']],
 ['Biotecnología',['Biotecnología vegetal','Microbiología','Genómica','Cultivo in vitro']],
 ['Ciencias del suelo',['Manejo de suelos','Fertilización','Gestión del agua','Sistemas de riego']],
 ['Protección vegetal',['Fitopatología','Control biológico','Micología','Entomología','Manejo integrado de plagas']],
 ['Economía y gestión',['Economía agrícola','Gestión de proyectos','Análisis financiero','Evaluación de impacto']],
 ['Tecnología y análisis de datos',['Estadística aplicada','Sistemas de información geográfica','Bioinformática','Teledetección','Agricultura de precisión']],
 ['Desarrollo rural',['Extensionismo','Desarrollo rural','Agricultura familiar','Sociología rural']],
 ['Investigación científica',['Diseño experimental','Comunicación científica','Modelación climática']]
];
const specifics={'Ingeniería ambiental':['Evaluación de impacto ambiental','Tratamiento de residuos'],'Gestión ambiental':['Proyectos ambientales','Gestión de recursos naturales'],'Fitopatología':['Hongos fitopatógenos','Enfermedades fúngicas','Enfermedades bacterianas','Enfermedades virales'],'Micología':['Hongos']};
const aliases={'Medio ambiente':['Experiencia ambiental','Environmental experience'],'Fitopatología':['Plant Pathology','Patología vegetal'],'Hongos':['Fungi','Hongo'],'Control biológico':['Biological Control'],'Gestión ambiental':['Gestión medioambiental','Environmental management'],'Agricultura sostenible':['Sustainable agriculture'],'Estadística aplicada':['Análisis estadístico','Applied statistics'],'Papa':['Patata','Potato','Solanum tuberosum'],'Enfermedades fúngicas':['Enfermedades causadas por hongos'],'Ciencias del suelo':['Edafología','Soil science']};
const related={'Fitopatología':['Micología','Hongos'],'Hongos':['Hongos fitopatógenos'],'Enfermedades fúngicas':['Hongos fitopatógenos'],'Ingeniería ambiental':['Gestión ambiental','Proyectos ambientales'],'Agricultura sostenible':['Agroecología']};
const make=(name,level,parents=[])=>({id:key(name),name,level,parents:parents.map(key),aliases:aliases[name]||[],related:(related[name]||[]).map(key),source:'Institucional',status:'Activo',version:1});
export function taxonomy(db){
 const base=outline.flatMap(([name,children])=>[make(name,1),...children.flatMap(child=>[make(child,2,[name]),...(specifics[child]||[]).map(term=>make(term,3,[child]))])]);
 base.find(x=>x.name==='Fitopatología').parents.push(key('Ciencias agrícolas'));
 const index=new Map(base.map(x=>[x.id,x]));
 for(const term of db.catalog)if(!index.has(key(term)))index.set(key(term),make(term,2,['Investigación científica']));
 const activeTerms=new Map(agrovocCache(db).filter(x=>x.concept).map(x=>[x.term,x.concept]));
 for(const name of ['Hongos','Fitopatología','Papa','Agricultura sostenible','Control biológico','Gestión ambiental','Microbiología']){
  const local=index.get(key(name)), external=activeTerms.get(name);
  if(!local||!external)continue;
  local.external={uri:external.uri,source:'AGROVOC',relation:'exactMatch'};
  local.aliases=[...new Set([...local.aliases,...[...external.prefLabel,...external.altLabel].filter(x=>['es','en'].includes(x.lang)).map(x=>x.value)])];
 }
 const soil=index.get(key('Ciencias del suelo'));
 if(soil&&activeTerms.has('Edafología'))soil.external={uri:activeTerms.get('Edafología').uri,source:'AGROVOC',relation:'closeMatch'};
 for(const c of db.taxonomy?.concepts||[])index.set(c.id,c);
 return [...index.values()];
}
const live=c=>c.status==='Activo';
const indexes=new WeakMap();
function indexFor(concepts){
 if(indexes.has(concepts))return indexes.get(concepts);
 const byId=new Map(concepts.map(c=>[c.id,c])), byAlias=new Map(), tokens=[];
 for(const c of concepts.filter(live)){
  const aliases=[...new Set([key(c.name),...c.aliases.map(key),c.id])].filter(Boolean);
  for(const alias of aliases){const hits=byAlias.get(alias)||[];hits.push(c);byAlias.set(alias,hits);tokens.push({c,a:' '+alias+' '});}
 }
 const value={byId,byAlias,tokens};indexes.set(concepts,value);return value;
}
export function resolveConcept(concepts,phrase){
 const q=key(phrase);
 if(!q)return {type:'Sin clasificar',matches:[]};
 const matches=indexFor(concepts).byAlias.get(q)||[];
 return {type:matches.length>1?'Ambigua':matches.length===0?'Sin clasificar':key(matches[0].name)===q?'Exacta':'Sinónimo',matches};
}
export function mention(concepts,phrase){
 const sentence=' '+key(phrase)+' ';
 const hits=indexFor(concepts).tokens.filter(x=>sentence.includes(x.a));
 const longest=hits.filter(x=>!hits.some(y=>x.c.id!==y.c.id&&y.a.includes(x.a)&&y.a.length>x.a.length));
 return [...new Map(longest.map(h=>[h.c.id,h.c])).values()];
}
function reaches(concepts,start,target,seen=new Set()){
 if(start===target)return true;
 if(seen.has(start))return false;
 seen.add(start);
 return (indexFor(concepts).byId.get(start)?.parents||[]).some(p=>reaches(concepts,p,target,seen));
}
function similar(concepts,actual,wanted){
 if(actual.id===wanted.id)return 'Exacta';
 if(reaches(concepts,actual.id,wanted.id))return 'Jerárquica';
 if(reaches(concepts,wanted.id,actual.id)||wanted.related.includes(actual.id)||actual.related.includes(wanted.id))return 'Relacionada';
 return '';
}
export function knowledge(db,p,concepts=taxonomy(db)){
 return [
  ...p.records.skills.flatMap(r=>{const match=resolveConcept(concepts,r.title);return match.matches.length===1?match.matches.map(c=>({c,r,state:r.status==='Verificado'?'Verificada':r.fileId?'Documentada':'Declarada',section:'Competencias'})):[];}),
  ...p.crops.flatMap(title=>resolveConcept(concepts,title).matches.map(c=>({c,state:'Declarada',section:'Cultivos'}))),
  ...['publications','projects','experience','education','training'].flatMap(kind=>p.records[kind].flatMap(r=>mention(concepts,[r.title,r.activities,r.responsibilities,r.organization,db.projects.find(x=>x.id===r.projectId)?.name].filter(Boolean).join(' ')).map(c=>({c,r,state:'Inferida',section:({publications:'Publicaciones',projects:'Proyectos',experience:'Experiencia',education:'Formación',training:'Capacitación'})[kind]}))))
 ];
}
export function semanticSearch(db,profiles,query){
 const concepts=taxonomy(db), desired=mention(concepts,query);
 return profiles.flatMap(p=>{
  if(!desired.length)return [];
  const known=knowledge(db,p,concepts);
  const matches=desired.flatMap(wanted=>{
   const found=known.map(hit=>({...hit,type:similar(concepts,hit.c,wanted)})).filter(x=>x.type).map(x=>({...x,weight:(x.type==='Exacta'?8:x.type==='Jerárquica'?4:2)+(x.state==='Verificada'?2:x.state==='Inferida'?-1:0)})).sort((a,b)=>b.weight-a.weight);
   const x=found[0];if(!x)return [];
   return [{concept:wanted.name,matched:x.c.name,type:x.type==='Exacta'&&!(' '+key(query)+' ').includes(' '+key(wanted.name)+' ')?'Sinónimo':x.type,state:x.state,section:x.section,weight:x.weight}];
  });
  return matches.length?[{id:p.id,matches,score:matches.reduce((n,x)=>n+x.weight,0)+matches.length*10}]:[];
 }).sort((a,b)=>b.score-a.score);
}
export function mapCounts(db,profiles){
 const concepts=taxonomy(db), indexed=profiles.map(p=>knowledge(db,p,concepts).filter(x=>x.state!=='Inferida'));
 return concepts.filter(live).map(c=>({...c,count:indexed.filter(entries=>entries.some(x=>reaches(concepts,x.c.id,c.id))).length}));
}
export function normaliseSkill(db,title){
 const match=resolveConcept(taxonomy(db),title);
 return match.matches.length===1?match.matches[0].name:title;
}
export function teamProfiles(db){return db.profiles.filter(available).map(p=>({...p,records:{...p.records,skills:p.records.skills.map(r=>({...r,title:normaliseSkill(db,r.title)}))}}));}
export function changeConcept(db,b,actor){
 const fail=message=>{throw Object.assign(Error(message),{status:400});};
 const state=db.taxonomy??={concepts:[],history:[],agrovoc:{}};
 const all=taxonomy(db), name=String(b.name||'').trim().slice(0,120), id=key(name);
 if(!id)fail('Escribe un concepto.');
 const old=all.find(c=>c.id===id), concept=structuredClone(old||make(name,Number(b.level)||2));
 const target=b.merge&&all.find(x=>x.id===key(b.merge)&&live(x));
 if(target){
  if(old?.level===1||!old||old.id===target.id||reaches(all,target.id,old.id))fail('La fusión no es válida.');
  const merged={...target,aliases:[...new Set([...target.aliases,old.name,...old.aliases])],parents:[...new Set([...target.parents,...old.parents])],related:[...new Set([...target.related,...old.related])],version:target.version+1};
  const changes=[{...old,status:'Fusionado',redirect:target.id,version:old.version+1},merged,...all.filter(c=>![old.id,target.id].includes(c.id)&&(c.parents.includes(id)||c.related.includes(id))).map(c=>({...c,parents:[...new Set(c.parents.map(x=>x===id?target.id:x))],related:[...new Set(c.related.map(x=>x===id?target.id:x))],version:c.version+1}))];
  state.concepts=state.concepts.filter(c=>!changes.some(x=>x.id===c.id)).concat(changes);
  if(!db.catalog.includes(target.name))db.catalog.push(target.name);
  for(const t of db.teams){t.requirements=[...new Set(t.requirements.map(r=>key(r)===id?target.name:r))];t.mandatory=[...new Set(t.mandatory.map(r=>key(r)===id?target.name:r))];}
 }else {
  concept.description=String(b.description||'').slice(0,800);
  concept.aliases=[...new Set([...concept.aliases,...String(b.aliases||'').split(',').map(s=>s.trim()).filter(Boolean)])].slice(0,30);
  const parents=String(b.parents||'').split(',').map(key).filter(Boolean);
  if(parents.some(p=>!all.some(x=>x.id===p&&live(x))||reaches(all,p,id)))fail('La jerarquía generaría un ciclo o apunta a un concepto inexistente.');
  if(parents.length)concept.parents=parents;
  const links=String(b.related||'').split(',').map(key).filter(Boolean);
  if(links.some(p=>p===id||!all.some(x=>x.id===p&&live(x))))fail('La relación no es válida.');
  concept.related=[...new Set([...concept.related,...links])];
  concept.status=b.active===false?'Inactivo':'Activo';concept.version=old?old.version+1:1;
  state.concepts=state.concepts.filter(c=>c.id!==id).concat(concept);
  if(live(concept)&&concept.level>1&&!db.catalog.includes(concept.name))db.catalog.push(concept.name);
 }
 state.history.unshift({date:new Date().toISOString(),actor,name,action:target?'Fusión':old?'Edición':'Alta'});
}