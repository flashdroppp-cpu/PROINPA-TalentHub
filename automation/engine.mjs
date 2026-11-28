import { randomUUID as id, createHash } from 'node:crypto';
import { norm, doi, validOrcid, today, completion, sections, states, departments } from '../domain.mjs';
import { table, linkedIn, documentText, isoDate } from './files.mjs';
import { validateDocument } from '../integral/documents.mjs';
import { resolveConcept, taxonomy, mention } from '../integral/taxonomy.mjs';

const clean=(v,max=400)=>String(v??'').trim().slice(0,max);
const now=()=>new Date().toISOString();
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const canonical=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim();
const alias=(v,values)=>values.find(s=>canonical(s)===canonical(v))||v;
const institution=v=>['umss','universidad mayor de san simon'].includes(canonical(v))?'Universidad Mayor de San Simón':clean(v);
const institutionalFields={
 name:['nombre completo','nombres y apellidos','nombre','full name','name'],
 email:['correo institucional','correo','email','e mail'],
 title:['cargo','puesto','title','position'],
 department:['area de trabajo','area','departamento','department'],
 staffId:['identificador institucional','codigo','matricula','employee id','staff id'],
 location:['ubicacion laboral','ubicacion','sede','location'],
 joined:['fecha de incorporacion','fecha ingreso','start date','joined'],
 orcid:['orcid','orcid id'],linkedin:['linkedin','url linkedin','perfil linkedin']
};
export const fieldLabels={name:'Nombre completo',email:'Correo institucional',title:'Cargo',department:'Área',staffId:'Identificador',location:'Ubicación',joined:'Incorporación',orcid:'ORCID declarado',linkedin:'URL de LinkedIn'};
export const sourceList=[
 ['roster','Planilla institucional','Disponible','Archivo autorizado','Perfiles, cargo y área',1],
 ['documents','Documentos institucionales','Disponible','Carga autorizada','CV y certificaciones con texto',1],
 ['linkedin','LinkedIn','Disponible','Exportación voluntaria','Experiencia, formación, habilidades, certificaciones, idiomas y proyectos',3],
 ['scientific','AutoDiscovery científico','Modo demostración','Datos ficticios','Identidades y publicaciones',1],
 ['orcid','ORCID','Requiere configuración','Token de lectura','Identidades y obras públicas',2],
 ['openalex','OpenAlex','Requiere configuración','API pública con clave opcional','Autores, afiliaciones y obras',1],
 ['crossref','Crossref','Requiere configuración','Consulta por DOI','Metadatos bibliográficos',1],
 ['projects','Proyectos','Disponible','Eventos internos','Participaciones institucionales',1],
 ['training','Capacitaciones colectivas','Disponible','Planilla autorizada','Asistentes y cursos',1],
 ['mail','Correo institucional','Modo demostración','Recepción local de archivos','Adjuntos profesionales',2],
 ['folders','Carpetas compartidas','Requiere configuración','Ubicación autorizada','Documentos y versiones',2],
 ['whatsapp','WhatsApp','Modo demostración','Recepción local de archivos','Certificados y documentos',3],
 ['voice','Notas de voz','No disponible','Transcripción autorizada','Actividades declaradas',3],
 ['web','Fuentes web autorizadas','Requiere configuración','Fuentes y permisos por aprobar','Evidencia profesional pertinente',1]
];
export function autoState(db){
 return db.automation??={runs:[],reviews:[],publications:{},jobs:[],documents:{},events:[],settings:{interval:7,paused:false},links:{}};
}
export function previewRoster(db,file,mapping){
 const grid=table(file);
 const [headers,...rows]=grid;
 if(!headers?.length||!rows.length||rows.length>500||headers.length>100)fail('Incluye encabezados y entre 1 y 500 trabajadores.');
 const fields=Object.fromEntries(Object.entries(institutionalFields).map(([key,variants])=>[key,headers.findIndex(h=>variants.includes(canonical(h)))]));
 if(mapping&&typeof mapping==='object')for(const key of Object.keys(fields)){
   const n=Number(mapping[key]);if(Number.isInteger(n)&&n>=-1&&n<headers.length)fields[key]=n;
 }
 const seen=new Set();
 const existing=new Set(db.profiles.flatMap(p=>rosterKeys({...p,orcid:p.orcid||p.discoveryOrcid})));
 const entries=rows.map((row,i)=>{
   const p=Object.fromEntries(Object.keys(fields).map(key=>[key,clean(row[fields[key]])]));
   p.email=norm(p.email);p.orcid=p.orcid.replace(/^https?:\/\/orcid\.org\//i,'').toUpperCase();
   if(p.department)p.department=alias(p.department,departments);
   const errors=[];
   if(!p.name)errors.push('Falta el nombre');
   if(p.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))errors.push('Correo inválido');
   if(p.orcid&&!validOrcid(p.orcid))errors.push('ORCID inválido');
   if(p.linkedin&&!/^https:\/\/(?:[a-z]{2}\.|www\.)?linkedin\.com\/in\/[\w%.-]+\/?$/i.test(p.linkedin))errors.push('URL de LinkedIn inválida');
   if(p.joined&&!isoDate(p.joined))errors.push('Fecha inválida');else p.joined=isoDate(p.joined);
   const keys=rosterKeys(p), duplicate=keys.some(k=>seen.has(k)||existing.has(k));
   if(!errors.length)keys.forEach(k=>seen.add(k));
   return {row:i+2,p,errors,duplicate};
 });
 return {headers,fields,entries};
}
function rosterKeys(p){
 const strong=[['id',p.staffId],['email',p.email],['orcid',p.orcid]].filter(([,v])=>v).map(([k,v])=>k+':'+norm(v));
 if(strong.length)return strong;
 return p.name?['name:'+canonical(p.name)+'|'+canonical(p.department)]:[];
}
function run(a,source,fn){
 const start=Date.now(), r={id:id(),source,date:now(),found:0,added:0,duplicates:0,pending:0,errors:[],created:0,documents:0,publications:0,zero:0,changes:[]};
 fn(r);
 r.ms=Date.now()-start; a.runs.unshift(r); a.runs=a.runs.slice(0,200);
 return r;
}
export function resolveIdentity(profiles,claim){
 const name=canonical(claim.name);
 const hits=profiles.map(p=>{
   const full=canonical(p.name), tokens=[...new Set(name.split(' ').filter(Boolean))], shared=tokens.filter(t=>full.split(' ').includes(t)).length;
   const exact=!!name&&full===name, variant=!!name&&tokens.length>=2&&shared===tokens.length;
   const staff=!!claim.staffId&&!!p.staffId&&canonical(claim.staffId)===canonical(p.staffId);
   const email=!!claim.email&&!!p.email&&norm(claim.email)===norm(p.email);
   const authenticated=!!claim.orcid&&p.identityConfirmed===true&&p.orcid===claim.orcid;
   const affiliation=claim.affiliations?.some(x=>canonical(x).includes('proinpa'))===true;
   const knownDoi=claim.dois?.some(x=>p.records.publications.some(r=>doi(r.doi)===doi(x)&&!!doi(x)))===true;
   const org=claim.affiliations?.some(x=>p.records.experience.some(e=>canonical(e.organization)&&canonical(x)===canonical(e.organization)))===true;
   const conflict=Boolean((exact||variant||staff||email||authenticated)&&((p.orcid&&claim.orcid&&p.orcid!==claim.orcid)||(claim.staffId&&p.staffId&&!staff)||(claim.email&&p.email&&!email)||((staff||email||authenticated)&&name&&!exact&&!variant)));
   const reasons=[exact?'Nombre completo coincidente':variant?'Variante del nombre':'',staff?'Identificador institucional coincidente':'',email?'Correo institucional coincidente':'',authenticated?'ORCID confirmado coincidente':'',affiliation?'Afiliación PROINPA declarada por la fuente':'',knownDoi?'DOI ya asociado':'',org?'Institución anterior coincidente':'',conflict?'Los identificadores o el nombre se contradicen':''].filter(Boolean);
   return {profileId:p.id,exact,variant,staff,email,authenticated,affiliation,knownDoi,org,conflict,reasons};
 }).filter(h=>h.exact||h.variant||h.staff||h.email||h.authenticated||h.knownDoi);
 const confirmed=hits.filter(h=>!h.conflict&&(h.staff||h.email||h.authenticated));
 if(confirmed.length===1&&!hits.some(h=>h.conflict&&(h.staff||h.email||h.authenticated)))return {state:'Identidad confirmada',...confirmed[0],options:hits.map(h=>h.profileId)};
 if(hits.some(h=>h.conflict))return {state:'Conflicto de identidad',options:hits.map(h=>h.profileId),reasons:hits.flatMap(h=>h.reasons)};
 if(hits.length>1)return {state:'Coincidencia ambigua',options:hits.map(h=>h.profileId),reasons:['Varios perfiles presentan coincidencias']};
 if(hits.length===1)return {state:hits[0].exact&&(hits[0].affiliation||hits[0].knownDoi||hits[0].org)?'Coincidencia fuerte':'Coincidencia insuficiente',...hits[0],options:[hits[0].profileId]};
 return {state:'Coincidencia insuficiente',options:[],reasons:['Sin identificadores coincidentes']};
}
function recordKey(kind,r){
 if(kind==='publications')return doi(r.doi)?'doi:'+doi(r.doi):['bib',canonical(r.title),r.year,canonical(r.authors)].join('|');
 if(kind==='skills'||kind==='languages')return canonical(r.title);
 if(kind==='projects')return r.projectId||canonical(r.title);
 const temporal=isoDate(kind==='training'?r.date:r.start);
 return [canonical(r.title),canonical(institution(r.organization)),temporal.length===4?temporal+'-01-01':temporal.length===7?temporal+'-01':temporal].join('|');
}
function prepare(db,kind,record){
 const r=Object.fromEntries(['title','organization','level','responsibilities','authors','journal','year','link','doi','duration','role','projectId','description'].map(k=>[k,clean(record[k],k==='responsibilities'?1200:400)]));
 for(const k of ['start','end','date'])r[k]=isoDate(record[k]);
 r.current=record.current===true;
 r.organization=institution(r.organization);r.doi=doi(r.doi);
 if(r.doi&&!/^10\.\d{4,9}\/\S+$/.test(r.doi))r.doi='';
 if(r.link&&!/^https?:\/\//i.test(r.link))r.link='';
 if(kind==='skills'){
   r.originalTitle=clean(record.originalTitle||record.title);
   const match=resolveConcept(taxonomy(db),r.originalTitle);
   if(match.matches.length===1&&match.matches[0].level>1){r.title=match.matches[0].name;r.taxonomyId=match.matches[0].id;}
 }
 if(kind==='training'){for(const key of ['issued','examDate','expires'])r[key]=isoDate(record[key]);r.credentialType=clean(record.credentialType);r.permanent=record.permanent===true;}
 if(['publications','training','experience','education','projects'].includes(kind))r.classification=mention(taxonomy(db),[r.title,r.responsibilities,r.description].join(' ')).map(c=>({id:c.id,state:'Inferida'}));
 if(kind==='projects'){
   const found=db.projects.find(x=>x.id===r.projectId||canonical(x.name)===canonical(r.title));
   r.projectId=found?.id||'';
 }
 return r;
}
export function connectPublication(db,r,source){
 const a=autoState(db), key=recordKey('publications',r);
 const work=a.publications[key]??={id:id(),title:r.title,year:r.year,doi:r.doi||'',origins:[]};
 if(source&&!work.origins.some(x=>x.source===source.key&&x.externalId===source.externalId))work.origins.push({source:source.key,externalId:source.externalId});
 r.publicationId=work.id;
}
function attach(db,a,p,kind,r,source,match,execution,opts={}){
 const key=recordKey(kind,r);
 const list=p.records[kind];
 const existing=list.find(item=>(item.importKey||recordKey(kind,item))===key);
 if(existing){
   const distinct=r.doi&&existing.doi&&doi(r.doi)!==doi(existing.doi);
   if(!distinct){
     if(kind==='publications')connectPublication(db,existing,source);
     existing.origins??=[];
     if(!existing.origins.some(x=>x.key===source.key&&x.externalId===source.externalId)){
       existing.origins.push({...source,collectedAt:now(),runId:execution.id,identity:match.state});
     }
     execution.duplicates++;
     return;
   }
 }
 if(kind==='publications')connectPublication(db,r,source);
 const before=completion(p).percent;
 r.id=id();
 r.importKey=key;
 r.date=r.date||today();
 if(r.start&&r.start.length<10)r.start=r.start.length===4?r.start+'-01-01':r.start+'-01';
 if(r.end&&r.end.length<10)r.end=r.end.length===4?r.end+'-01-01':r.end+'-01';
 r.status=states[0];r.source=source.label;r.identityState=match.state;
 r.origins=[{...source,collectedAt:now(),runId:execution.id,identity:match.state}];
 if(opts.document){
   const doc=a.documents[opts.document];
   if(doc&&/\.pdf$/i.test(doc.name)&&Buffer.from(doc.data.slice(0,12),'base64').subarray(0,5).toString()==='%PDF-'){
     r.fileId=id();p.records.documents.push({id:r.fileId,title:doc.name,mime:'application/pdf',automationDocument:opts.document,recordId:r.id,kind,date:today()});
   }
 }
 list.push(r);
 p.updated=today();p.lastSync=now();
 execution.added++;if(kind==='publications')execution.publications++;
 if(opts.zero)execution.zero++;
 execution.changes.push({profileId:p.id,kind,recordId:r.id,before,after:completion(p).percent});
}
function queueReview(a,proposal,execution){
 const fingerprint=createHash('sha256').update(JSON.stringify([proposal.kind,proposal.record,proposal.source.key,proposal.source.externalId,proposal.claim])).digest('hex');
 if(a.reviews.some(x=>x.fingerprint===fingerprint)){execution.duplicates++;return;}
 a.reviews.unshift({...proposal,id:id(),fingerprint,date:now(),runId:execution.id,status:'Pendiente'});
 execution.pending++;
}
function stage(db,a,execution,proposal,opts={}){
 const {kind,source,claim}=proposal;
 const record=kind==='identity'?proposal.record:prepare(db,kind,proposal.record);
 const match=opts.profile?{state:'Identidad confirmada',profileId:opts.profile.id,options:[opts.profile.id],reasons:[opts.reason||'Perfil seleccionado explícitamente']}:
   resolveIdentity(db.profiles,claim||{});
 const p=db.profiles.find(p=>p.id===match.profileId);
 let reason=proposal.reason;
 if(kind==='identity')reason='La atribución científica requiere confirmación documentada';
 if(kind==='skills'&&!record.taxonomyId)reason='La competencia requiere una equivalencia inequívoca del catálogo';
 if(kind==='projects'&&!record.projectId)reason='El proyecto debe vincularse a un proyecto institucional';
 if(!record.title&&kind!=='identity')reason='Faltan datos estructurados';
 const possible=p&&kind==='publications'&&p.records.publications.find(r=>canonical(r.title)===canonical(record.title)&&r.year&&String(r.year)===record.year&&recordKey(kind,r)!==recordKey(kind,record));
 if(possible)reason='Publicación similar con identificador distinto o ausente';
 execution.found++;
 if(!p||match.state!=='Identidad confirmada'||reason){
   queueReview(a,{...proposal,record,match,reason:reason||match.state,existing:possible?{title:possible.title,doi:possible.doi}:null,document:opts.document},execution);
   return;
 }
 attach(db,a,p,kind,record,source,match,execution,opts);
}
const origin=(key,label,externalId,evidence='',url='')=>({key,label,externalId:clean(externalId),evidence:clean(evidence,350),url:clean(url,500)});

export function importRoster(db,file,mapping){
 const a=autoState(db), preview=previewRoster(db,file,mapping);
 return run(a,'roster',r=>{
   for(const row of preview.entries){
     r.found++;
     if(row.errors.length){r.errors.push('Fila '+row.row+' · '+row.errors.join(', '));continue;}
     if(row.duplicate){r.duplicates++;continue;}
     const p={...row.p,id:id(),bio:'',crops:[],na:[],updated:today(),confirmed:'',discoveryOrcid:row.p.orcid,orcid:'',records:Object.fromEntries(Object.keys(sections).map(k=>[k,[]])),createdSource:'Planilla institucional'};
     if(!departments.includes(p.department)&&p.department&&!db.importedDepartments?.includes(p.department))(db.importedDepartments??=[]).push(p.department);
     db.profiles.push(p);r.created++;r.added++;r.zero++;
     a.jobs.push({id:id(),type:'scientific',profileId:p.id,status:'En cola',due:now(),automatic:true,attempts:0});
   }
 });
}
function rowsForLinkedIn(file){
 const types={positions:'experience',education:'education',skills:'skills',certifications:'training',languages:'languages',projects:'projects'};
 return linkedIn(file).flatMap(([type,grid,filename])=>{
  const headerIndex=grid.findIndex(row=>row.map(canonical).some(x=>['title','company name','school name','name','skill','language','project name','projectname'].includes(x)));
  if(headerIndex<0)return [];
  const headers=grid[headerIndex].map(canonical);
  return grid.slice(headerIndex+1).map((row,i)=>{
   const get=(...names)=>{const index=headers.findIndex(h=>names.includes(h));return row[index]||'';};
   const end=get('finished on','end date','enddate','ended on');
   const kind=types[type];
   const record={
    title:get('title','degree name','degree','name','skill','language','project name','projectname')||(kind==='education'?get('school name'):''),
    organization:get('company name','school name','authority','organization'),level:get('proficiency'),start:get('started on','start date','startdate'),
    end,date:get('started on','date','issued on'),responsibilities:get('description','notes'),current:kind==='experience'&&/^(present|actualidad)$/i.test(end)
   };
   const fingerprint=createHash('sha256').update(JSON.stringify([filename,record])).digest('hex');
   return {kind,record,source:origin('linkedin','Exportación de LinkedIn',fingerprint,filename+' · fila '+(headerIndex+i+2))};
  });
 });
}
export function ingestLinkedIn(db,p,files){
 const a=autoState(db);
 return run(a,'linkedin',r=>{
   for(const file of files){
     try{
       validateDocument(file.name,file.data,db.documentLimits);
       const rows=rowsForLinkedIn(file);
       if(!rows.length && /\.pdf$/i.test(file.name||'')){
         const extracted=extract(documentText(file));
         if(!extracted.length)throw Error('El PDF necesita revisión o extracción de texto adicional.');
         for(const x of extracted)stage(db,a,r,{...x,source:origin('linkedin','PDF de LinkedIn',file.name+'|'+x.record.title,x.evidence)},{profile:p,reason:'Exportación asignada por el usuario'});
       }else if(!rows.length)throw Error('No se encontraron archivos profesionales compatibles.');
       for(const x of rows)stage(db,a,r,x,{profile:p,reason:'Exportación asignada por el usuario'});
     }catch(error){r.errors.push(clean(file.name,80)+' · '+error.message);}
   }
 });
}
function extract(text){
 return text.split(/\r?\n/).slice(0,3000).flatMap(line=>{
  const m=line.match(/^\s*(Curso|Certificaci[oó]n|Capacitaci[oó]n|Formaci[oó]n|Experiencia|Competencia|Idioma|Publicaci[oó]n)\s*:\s*(.+)$/i);
  if(!m)return [];
  const type=canonical(m[1]), kind=({formacion:'education',experiencia:'experience',competencia:'skills',idioma:'languages',publicacion:'publications'})[type]||'training';
  const [title,organization,start,end]=m[2].split('|').map(s=>s.trim());
  return [{kind,record:{title,organization,start,end,date:kind==='training'?start:undefined,doi:kind==='publications'?organization:undefined},evidence:line}];
 });
}
export function ingestDocuments(db,files,sourceKey='documents'){
 const a=autoState(db), label=sourceList.find(x=>x[0]===sourceKey)?.[1]||'Documento institucional';
 return run(a,sourceKey,r=>{
  for(const file of files){
   try {
    const name=clean(file?.name,150).split(/[\\/]/).at(-1);
    const checked=validateDocument(name,file?.data,db.documentLimits), hash=checked.hash;
    const log=(db.documentLog??=[]);
    const entry={id:id(),name,source:sourceKey,date:now(),status:checked.status};log.unshift(entry);
    if(a.documents[hash]){r.found++;r.duplicates++;entry.status='Duplicado';continue;}
    let text='', extractionError='';
    try{text=documentText(file);}catch(error){extractionError=error.message;}
    const capture=pattern=>text.match(pattern)?.[1]?.trim()||'';
    const claim={name:capture(/^(?:Nombre(?: completo)?|Participante|Profesional)\s*:\s*(.+)$/im),staffId:capture(/^(?:Identificador|C[oó]digo)\s*:\s*(.+)$/im),email:capture(/^Correo institucional\s*:\s*(.+)$/im)};
    const items=extract(text);
    const dates={issued:isoDate(capture(/^Fecha de emisi[oó]n\s*:\s*(.+)$/im)),examDate:isoDate(capture(/^Fecha de examen\s*:\s*(.+)$/im)),expires:isoDate(capture(/^(?:Vence|Fecha de vencimiento|Vencimiento)\s*:\s*(.+)$/im))};
    if(!items.length&&/certificado/i.test(text)){
      const title=text.split(/\r?\n/).find(s=>/^(Taller|Seminario)\b/i.test(s));
      if(title)items.push({kind:'training',record:{title},evidence:title});
    }
    a.documents[hash]={name,data:file.data,source:sourceKey,collectedAt:now()};
    r.documents++;
    if(!items.length){
      r.found++; if(extractionError)r.errors.push(name+' · '+extractionError);
      queueReview(a,{kind:'training',record:{title:''},source:origin(sourceKey,label,hash,name),claim,match:resolveIdentity(db.profiles,claim),reason:extractionError||'El contenido requiere clasificación y transcripción',document:hash},r);
    }
    const before=r.pending;
    for(const x of items){
      if(x.kind==='training')Object.assign(x.record,dates,{credentialType:/toefl\s+ibt/i.test(x.record.title)&&/\bets\b/i.test(x.record.organization||'')?'toefl-ibt':''});
      stage(db,a,r,{...x,claim,source:origin(sourceKey,label,hash+'|'+x.kind+'|'+x.record.title,x.evidence)},{document:hash,zero:sourceKey!=='whatsapp'});
    }
    entry.status=!items.length&&checked.scanned?'Pendiente de OCR':!items.length||r.pending>before?'Pendiente de revisión':'Procesado';
   }catch(error){
    (db.documentLog??=[]).unshift({id:id(),name:clean(file?.name,150),source:sourceKey,date:now(),status:error.documentStatus||'Error de procesamiento'});
    r.errors.push(clean(file?.name,80)+' · '+error.message);
   }
  }
 });
}
export function ingestTraining(db,file,title,organization,date){
 const a=autoState(db), t=clean(title), when=isoDate(date);
 if(!t||when.length!==10)fail('Ingresa el nombre y la fecha de la capacitación.');
 validateDocument(file.name,file.data,db.documentLimits);
 const rows=table(file);
 if(rows.length<2||rows.length>501)fail('Incluye entre 1 y 500 asistentes.');
 const columns=rows[0].map(canonical), position=key=>columns.findIndex(x=>institutionalFields[key].includes(x));
 return run(a,'training',r=>{
   for(const row of rows.slice(1)){
    const claim=Object.fromEntries(['name','staffId','email'].map(key=>[key,clean(row[position(key)])]));
    stage(db,a,r,{kind:'training',record:{title:t,organization,date:when},claim,source:origin('training','Capacitación institucional',[t,when,claim.staffId||claim.email||claim.name].join('|'),t)},{zero:true});
   }
 });
}
export function review(db,input){
 const a=autoState(db), x=a.reviews.find(y=>y.id===input.id);
 if(!x||!['Pendiente','Pospuesta','Confirmación solicitada'].includes(x.status))fail('La excepción ya fue resuelta.',409);
 if(!['approve','reject','duplicate','defer','confirm'].includes(input.decision))fail('Decisión inválida.');
 const p=db.profiles.find(y=>y.id===input.profileId);
 if(input.decision==='approve'||input.decision==='confirm'){
   if(!p)fail('Selecciona un perfil autorizado.');
   if(input.decision==='approve'&&(x.match.state==='Conflicto de identidad'||x.match.state==='Coincidencia ambigua')&&!clean(input.note))fail('Explica la corrección de identidad.');
 }
 const decision={approve:'Aprobada',reject:'Rechazada',duplicate:'Duplicado',defer:'Pospuesta',confirm:'Confirmación solicitada'}[input.decision];
 const result=run(a,x.source.key,r=>{
   r.found++;
   if(input.decision==='approve'){
     if(x.kind==='identity'){
       const value=clean(x.record.orcid).toUpperCase();
       if(!validOrcid(value)||db.profiles.some(y=>y.id!==p.id&&y.orcid===value)||p.orcid&&p.orcid!==value)fail('El ORCID presenta un conflicto que requiere corrección.');
       if(a.optOut?.[p.id]&&x.source.key!=='scientific')fail('Este perfil tiene suspendida la sincronización externa.');
       p.orcid=value;p.identityConfirmed=true;p.identitySource=x.source.key;p.lastSync=now();r.added++;
       a.links[p.id]??={};a.links[p.id].orcid={value,confirmedAt:now(),source:x.source.label};
     }else{
       const kind=input.kind||x.kind;
       if(!Object.hasOwn(sections,kind)||kind==='documents')fail('Categoría inválida.');
       const record=prepare(db,kind,{...x.record,title:input.title||x.record.title,projectId:input.projectId||x.record.projectId});
       if(!record.title||kind==='skills'&&!record.taxonomyId||kind==='projects'&&!record.projectId)fail('Completa el título o vincula el catálogo institucional.');
       attach(db,a,p,kind,record,x.source,{state:'Identidad confirmada'},r,{document:x.document});
     }
   }
   if(input.decision==='duplicate')r.duplicates++;
   if(input.decision==='confirm')db.notifications.unshift({id:id(),to:p.id,message:'Confirma con Recursos humanos la atribución de '+(x.record.title||'un identificador científico')+'.',date:today(),read:false});
 });
 x.status=decision;x.resolvedAt=now();x.note=clean(input.note);x.selectedProfileId=p?.id||'';
 return result;
}
export function applyDiscovery(db,profileId,bundle,source='scientific'){
 const a=autoState(db), p=db.profiles.find(x=>x.id===profileId);
 if(!p)fail('Perfil inexistente.',404);
 const links=a.links[p.id]||{};
 return run(a,source,r=>{
  for(const candidate of bundle.identities||[]){
   const claim={...candidate.claim,name:candidate.claim.name||p.name};
   stage(db,a,r,{kind:'identity',record:{orcid:candidate.orcid},claim,source:candidate.source});
  }
  for(const item of bundle.works||[]){
   const existingDoi=source==='crossref'&&p.records.publications.some(r=>doi(r.doi)===doi(item.record.doi)&&!!doi(r.doi));
   const verified=existingDoi||source==='scientific'&&p.createdSource||links.orcid&&p.identityConfirmed&&p.identitySource!=='scientific'&&p.orcid===links.orcid.value&&item.claim.orcid===p.orcid;
   stage(db,a,r,item,verified?{profile:p,reason:source==='scientific'?'Identidad de datos ficticios conocida':existingDoi?'DOI ya asociado al perfil':'Identificador científico confirmado',zero:true}:{});
  }
  r.errors.push(...(bundle.errors||[]));
  p.lastSync=now();
 });
}
export function demoDiscovery(p){
 if(!p.createdSource)return {works:[],identities:[]};
 const fixtureId='ficticio-'+p.id.slice(0,8);
 const n=Number.parseInt(p.id.slice(0,6),16)%1000000;
 const base='00000099'+String(n).padStart(7,'0');
 const sum=[...base].reduce((total,digit)=>(total+Number(digit))*2,0);
 const value=(base+'0123456789X'[(12-sum%11)%11]).match(/.{4}/g).join('-');
 const claim={name:p.name,affiliations:['Fundación PROINPA de demostración']};
 return {identities:[{orcid:value,claim,source:origin('scientific','ORCID · coincidencia ficticia',fixtureId,'Nombre y afiliación de demostración')}],works:[
 {kind:'publications',record:{title:'Validación ficticia de ensayos en papa · '+p.name,authors:p.name,year:'2025',doi:'10.99999/'+fixtureId},claim,source:origin('scientific','Publicación científica ficticia',fixtureId,'Conjunto local ficticio')},
 {kind:'publications',record:{title:'Validación ficticia de ensayos en papa · '+p.name,authors:p.name,year:'2025',doi:'10.99999/'+fixtureId},claim,source:origin('scientific','Metadatos bibliográficos ficticios',fixtureId+'-metadata','Conjunto local ficticio')}
 ]};
}
export function noteProject(db,p,record,project){
 const a=autoState(db), entry=origin('projects','Proyecto institucional',project.id,project.name);
 record.source=entry.label;record.identityState='Identidad confirmada';
 record.origins=[{...entry,collectedAt:now()}];
 a.events.unshift({id:id(),profileId:p.id,projectId:project.id,date:now(),type:'Participación vinculada'});
 run(a,'projects',r=>{r.found=1;r.added=1;r.zero=1;});
}
export function automationView(db){
 const a=autoState(db), r=a.runs;
 const total=key=>r.reduce((n,x)=>n+(x[key]||0),0);
 const added=total('added'), found=total('found');
 return {lessons:sourceList,runs:r.slice(0,40),jobs:a.jobs.slice(-50).reverse(),reviews:a.reviews.map(({document,...x})=>({...x,hasDocument:!!document})),settings:a.settings,metrics:{
  created:total('created'),found,added,publications:total('publications'),documents:total('documents'),duplicates:total('duplicates'),
  pending:a.reviews.filter(x=>['Pendiente','Pospuesta','Confirmación solicitada'].includes(x.status)).length,errors:r.reduce((n,x)=>n+x.errors.length,0),
  zero:added?Math.round(total('zero')*100/added):null,review:found?Math.round(total('pending')*100/found):null,
  duplicateRate:found?Math.round(total('duplicates')*100/found):null
 }};
}
export function attachment(db,id){
 const a=autoState(db), row=a.reviews.find(x=>x.id===id);
 return row?.document?a.documents[row.document]:null;
}