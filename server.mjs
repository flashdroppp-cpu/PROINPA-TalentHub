import { createServer } from 'node:http';
import { randomUUID as uuid } from 'node:crypto';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { roles, sections, states, departments, crops, weights, completion, years, coverage, candidates, directory, seed, doi, norm, validOrcid, today } from './domain.mjs';
import { pdf } from './pdf.mjs';
import { lookupDoi } from './crossref.mjs';
import { autoState, previewRoster, importRoster, fieldLabels, ingestLinkedIn, ingestDocuments, ingestTraining, review as reviewException, applyDiscovery, demoDiscovery, automationView, attachment, noteProject, connectPublication } from './automation/engine.mjs';
import { scientificBundle, scientificConfig } from './automation/science.mjs';
import { readFolder } from './automation/folder.mjs';
const folderPath=process.env.TALENT_DOCUMENT_FOLDER||'';
import { validateDocument, limits as defaultLimits } from './integral/documents.mjs';
import { available,working,validity,credentialDates,reminders,defaultRules,reminderDays } from './integral/credentials.mjs';
import { taxonomy,mapCounts,semanticSearch,teamProfiles,normaliseSkill,resolveConcept,changeConcept } from './integral/taxonomy.mjs';
import { agrovocCache,fetchAgrovoc,agrovocTerms } from './integral/agrovoc.mjs';
import { requirements,assess,draft,docx,readOpportunity } from './integral/cv.mjs';
const science=scientificConfig();
const temporary=new Map();
const employmentStates=['Activo','Temporalmente no disponible','En licencia','Desvinculado','Archivado'];
const previews=new WeakMap();
const cvPreviews=new WeakMap();
const system={role:'admin',internal:true};
const knownDepartments=d=>[...departments,...(d.importedDepartments||[])];
const crossrefEnabled=process.env.TALENT_CROSSREF==='1';
const doiPreviews=new WeakMap();

const root=import.meta.dirname;
if (process.env.TALENT_MODE && process.env.TALENT_MODE!=='demo') throw new Error('Solo está disponible el modo demostración.');
const dataDir=resolve(process.env.TALENT_DATA_DIR||join(root,'.data'));
const file=join(dataDir,'demo.json');
await mkdir(dataDir,{recursive:true});
let db;
try { db=JSON.parse(await readFile(file,'utf8')); }
catch(error){ if(error.code!=='ENOENT') throw error; db=seed(); await writeFile(file,JSON.stringify(db)); }
for(const j of db.automation?.jobs||[])if(j.status==='Procesando')j.status='En cola';
let queue=Promise.resolve();
const sessions=new Map();
const staticFiles={'/':['index.html','text/html'],'/app.mjs':['app.mjs','text/javascript'],'/styles.css':['styles.css','text/css']};
const labels={basics:'Datos profesionales',orcid:'ORCID',...sections};
const degrees=['Técnico superior','Licenciatura','Especialidad','Maestría','Doctorado'];
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const clean=(v,max=240)=>String(v??'').trim().slice(0,max);
const required=(v,label)=>clean(v)||fail('Completa '+label+'.');
const array=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'))]:[];
const matching=(items,id)=>items.find(item=>item.id===id)||fail('Registro inexistente.',404);
const userKey=s=>s.role==='professional'?s.profileId:s.role;
const can=(s,...allowed)=>{if(!allowed.includes(s.role)) fail('Tu rol no tiene acceso a esta acción.',403);};
const own=(db,s)=>matching(db.profiles,s.profileId);
function emit(db,s,action,subject,detail=''){
  db.audit.unshift({id:uuid(),actor:userKey(s),role:s.role,action,subject,detail,date:new Date().toISOString()});
}
function notify(db,to,message){db.notifications.unshift({id:uuid(),to,message,date:today(),read:false});}
function canRead(p,s){return s.profileId===p.id||s.role==='hr';}
const current=d=>d.profiles.filter(working);
function safeProfile(p,s){
  const privateAccess=canRead(p,s);
  const {records,email,staffId,linkedin,discoveryOrcid,employmentHistory,...rest}=p;
  const allowed=s.role==='coordinator'?['education','experience','skills','projects','publications']:['skills','projects','publications'];
  const filtered=Object.fromEntries(Object.entries(records).map(([key,list])=>[key,privateAccess?list.map(r=>['training','languages'].includes(key)?{...r,validity:validity(r,today(),db.validityRules)}:r):allowed.includes(key)?list.map(r=>({
    id:r.id,title:r.title,level:r.level,projectId:r.projectId,role:r.role,year:r.year,doi:key==='publications'?r.doi:undefined,
    status:key==='skills'?r.status:undefined,source:r.source,origins:r.origins?.map(({label,collectedAt})=>({label,collectedAt}))
  })):[]]));
  if(!privateAccess)return {id:p.id,name:p.name,title:p.title,department:p.department,location:'',crops:p.crops,employment:p.employment||'Activo',records:filtered,years:s.role==='coordinator'?years(p):0,completion:{percent:0,missing:[]}};
  return {...rest,employment:p.employment||'Activo',email,staffId,linkedin,employmentHistory,records:filtered,years:years(p),completion:completion(p)};
}
async function mutate(s,body){
  if(s.role==='professional'&&!working(own(db,s)))fail('El acceso laboral está suspendido.',403);
  const next=structuredClone(db);
  const result=await command(next,s,body);
  if(body.op==='expiryTick'&&!result.count)return result;
  const temp=file+'.tmp';
  await writeFile(temp,JSON.stringify(next));
  await rename(temp,file);
  db=next;
  if(body.op==='employment'&&!working(matching(db.profiles,body.id)))for(const [token,session] of sessions)if(session.profileId===body.id)sessions.delete(token);
  return result;
}
function dispatch(s,body){
  const operation=queue.then(()=>mutate(s,body));
  queue=operation.catch(()=>{});
  return operation;
}
function importFiles(input){
  if(!Array.isArray(input)||input.length<1||input.length>3)fail('Selecciona hasta tres archivos por lote.');
  return input;
}
function enqueue(a,type,profileId){
  if(type!=='scientific'&&a.optOut?.[profileId])fail('El perfil tiene suspendida la sincronización externa.',409);
  if(a.jobs.some(x=>x.type===type&&x.profileId===profileId&&['En cola','Procesando'].includes(x.status)))return false;
  a.jobs.push({id:uuid(),type,profileId,status:'En cola',due:new Date().toISOString(),attempts:0});
  return true;
}
function schedule(a,d){
  const threshold=Date.now()-86400000*a.settings.interval;
  const folder=a.jobs.findLast(j=>j.type==='folders');
  if(folderPath&&(!folder||['Finalizada','Error'].includes(folder.status)&&Date.parse(folder.finished)<Date.now()-86400000))enqueue(a,'folders',null);
  const recent=new Map();
  for(const job of a.jobs)recent.set(job.type+'|'+job.profileId,job);
  for(const p of current(d)){
    const sources=p.createdSource?['scientific']:['orcid','openalex','crossref'].filter(key=>science[key]&&a.links[p.id]?.orcid&&p.identitySource!=='scientific');
    for(const type of sources){
      if(type!=='scientific'&&a.optOut?.[p.id])continue;
      const last=recent.get(type+'|'+p.id);
      if(!last||['Finalizada','Error'].includes(last.status)&&Date.parse(last.finished)<threshold)enqueue(a,type,p.id);
    }
  }
}
function command(d,s,b){
  switch(b.op){
    case 'accessAudit':{
      if(!s.internal)fail('Operación interna.',403);
      (d.privateAudit??=[]).unshift({actor:b.actor,action:b.action,target:b.target,date:new Date().toISOString()});
      return {ok:true};
    }
    case 'employment':{
      can(s,'hr');const p=matching(d.profiles,b.id);
      if(!employmentStates.includes(b.state))fail('Estado laboral inválido.');
      const previous=p.employment||'Activo';
      if(previous===b.state)return {ok:true};
      const reason=required(b.reason,'el motivo interno');
      (p.employmentHistory??=[]).unshift({previous,state:b.state,date:today(),actor:userKey(s),reason});
      p.employment=b.state;
      if(!working(p)){
       const a=autoState(d);
       for(const j of a.jobs)if(j.profileId===p.id&&['En cola','Procesando'].includes(j.status))j.status='Cancelada';
       for(const request of d.accessRequests||[])if(request.profileId===p.id&&['Aprobada','Pendiente'].includes(request.status))request.status='Revocada';
      }
      emit(d,s,'Cambió estado laboral',p.name,b.state);break;
    }
    case 'taxonomyEdit':can(s,'hr','admin');changeConcept(d,b,userKey(s));break;
    case 'agrovocStore':{
      if(!s.internal)fail('Operación interna.',403);
      const tax=d.taxonomy??={concepts:[],history:[],agrovoc:{}};
      (tax.agrovoc??={})[b.result.term]=b.result;break;
    }
    case 'docLimits':{
      can(s,'admin');const ext=required(b.extension,'el tipo'), size=Number(b.size);
      if(!Object.hasOwn(defaultLimits,ext)||!Number.isInteger(size)||size<1||size>50)fail('El límite debe estar entre 1 y 50 MB.');
      (d.documentLimits??={})[ext]=size;break;
    }
    case 'expiryTick':{
      if(!s.internal)fail('Operación interna.',403);
      return {count:reminders(d,today(),uuid)};
    }
    case 'expirySettings':{
      can(s,'hr');const days=String(b.days).split(',').map(x=>x.trim()).filter(Boolean).map(Number);
      if(!days.length||days.some(x=>!Number.isInteger(x)||x<0||x>365))fail('Indica días válidos separados por comas.');
      d.validitySettings=[...new Set(days)];break;
    }
    case 'expiryRule':{
      can(s,'hr');const id=required(b.id,'el identificador'), title=required(b.title,'el título'), issuer=required(b.issuer,'el emisor'), source=required(b.source,'la fuente'), months=Number(b.months);
      if(!source.startsWith('https://')||!Number.isInteger(months)||months<1||months>120||!['examDate','issued'].includes(b.base))fail('Revisa la regla de vigencia.');
      const rules=d.validityRules??=structuredClone(defaultRules), old=rules.find(x=>x.id===id);
      if(old){(d.validityHistory??=[]).unshift(old);rules.splice(rules.indexOf(old),1);}
      rules.push({id,title,issuer,source,months,base:b.base,checked:today(),approved:true,version:(old?.version||0)+1});break;
    }
    case 'requestAccess':{
      can(s,'coordinator');const p=matching(current(d),b.profileId);
      const purpose=required(b.purpose,'la finalidad');
      const a={id:uuid(),profileId:p.id,requester:userKey(s),status:'Pendiente',purpose,date:new Date().toISOString()};
      (d.accessRequests??=[]).unshift(a);notify(d,p.id,'Coordinación solicitó un CV para '+purpose+'.');notify(d,'hr','Solicitud de CV · '+p.name);
      emit(d,s,'Solicitó CV',p.name);break;
    }
    case 'decideAccess':{
      const a=matching(d.accessRequests||[],b.id),p=matching(d.profiles,a.profileId);
      if(!canRead(p,s))fail('Acceso denegado.',403);
      if(!['Aprobada','Rechazada','Revocada'].includes(b.status)||!working(p)|| (a.status!=='Pendiente'&&b.status!=='Revocada'))fail('La solicitud no se puede actualizar.');
      a.status=b.status;a.expires=b.status==='Aprobada'?Date.now()+86400000:0;a.decidedBy=userKey(s);emit(d,s,'Resolvió acceso a CV',p.name,a.status);break;
    }
    case 'saveCv':{
      can(s,'hr','professional');const p=s.role==='professional'?own(d,s):matching(d.profiles,b.profileId);
      const list=d.cvs??=[],old=b.id?matching(list,b.id):null;
      if(old&&old.profileId!==p.id)fail('Acceso denegado.',403);
      const title=required(b.title,'el nombre del CV'),raw=clean(b.body,20000);
      if(!raw)fail('El documento está vacío.');
      const v={body:raw,date:new Date().toISOString(),author:userKey(s),manual:!(cvPreviews.get(s)?.profileId===p.id&&cvPreviews.get(s)?.body.trim()===raw)&&!old?.versions.some(v=>!v.manual&&v.body===raw),requirements:clean(b.requirements,12000)};
      if(old){old.title=title;old.versions.unshift(v);}
      else list.unshift({id:uuid(),profileId:p.id,title,funder:clean(b.funder),template:clean(b.template),language:clean(b.language),versions:[v]});
      return {id:(old||list[0]).id};
    }
    case 'roster': {
      can(s,'hr');
      const preview=previews.get(s);
      if(!preview||preview.id!==b.preview||Date.now()>preview.expires)fail('Vuelve a preparar la vista previa.',409);
      const result=importRoster(d,preview.file,b.mapping);
      emit(d,s,'Importó planilla',preview.file.name,String(result.created));
      return result;
    }
    case 'linkedInImport': {
      can(s,'professional','hr');
      const p=s.role==='professional'?own(d,s):matching(d.profiles,b.profileId);
      if(b.authorized!==true)fail('Confirma la autorización de la exportación.');
      const result=ingestLinkedIn(d,p,importFiles(b.files));
      emit(d,s,'Importó exportación profesional',p.name,String(result.added));
      return result;
    }
    case 'documentImport': {
      can(s,'hr');
      const source=['mail','whatsapp'].includes(b.source)?b.source:'documents';
      const result=ingestDocuments(d,importFiles(b.files),source);
      emit(d,s,'Procesó lote documental',source,String(result.documents));
      return result;
    }
    case 'institutionalRole': {
      can(s,'hr');
      const p=matching(d.profiles,b.profileId), title=required(b.title,'el cargo');
      const department=required(b.department,'el área');
      if(!knownDepartments(d).includes(department))fail('Selecciona un área institucional.');
      if(p.title===title&&p.department===department)return {ok:true};
      const a=autoState(d);
      const event={id:uuid(),profileId:p.id,source:'roster',date:new Date().toISOString(),type:'Cambio de cargo',previous:{title:p.title,department:p.department},current:{title,department}};
      a.events.unshift(event);
      p.institutionalHistory??=[];p.institutionalHistory.unshift(event);
      p.title=title;p.department=department;p.updated=today();p.lastSync=new Date().toISOString();
      emit(d,s,'Actualizó cargo institucional',p.name,title);
      return {ok:true};
    }
    case 'trainingImport': {
      can(s,'hr');
      const result=ingestTraining(d,b.file,b.title,b.organization,b.date);
      emit(d,s,'Importó asistencia',b.title,String(result.added));
      return result;
    }
    case 'autoReview': {
      can(s,'hr');
      const result=reviewException(d,b);
      emit(d,s,'Resolvió excepción de automatización',b.id,b.decision);
      return result;
    }
    case 'syncEnqueue': {
      can(s,'hr','admin');
      const a=autoState(d), source=b.source;
      if(source==='folders'){
        if(!folderPath)fail('Configura una carpeta autorizada en el servidor.');
        return {ok:true,created:enqueue(a,source,null)};
      }
      if(source!=='scientific'&&(!Object.hasOwn(science,source)||!science[source]))fail('La fuente requiere configuración.');
      const p=matching(current(d),b.profileId);
      if(source!=='scientific'&&p.createdSource)fail('Los perfiles de la planilla ficticia usan el conector de demostración.');
      const created=enqueue(a,source,p.id);
      if(created)emit(d,s,'Programó sincronización',p.name,source);
      return {ok:true,created};
    }
    case 'syncSettings': {
      can(s,'hr','admin');
      const interval=Number(b.days);
      if(!Number.isInteger(interval)||interval<1||interval>90)fail('El intervalo debe estar entre 1 y 90 días.');
      const a=autoState(d); a.settings={...a.settings,interval,paused:b.paused===true};
      emit(d,s,'Configuró AutoSync',String(interval));break;
    }
    case 'cancelSync': {
      can(s,'hr','admin'); const a=autoState(d), job=matching(a.jobs,b.id);
      if(job.status!=='En cola')fail('Solo se puede cancelar una tarea en cola.');
      job.status='Cancelada';emit(d,s,'Canceló sincronización',job.id);break;
    }
    case 'disconnect': {
      can(s,'professional','hr');
      const p=s.role==='professional'?own(d,s):matching(d.profiles,b.profileId), a=autoState(d);
      if(a.links[p.id]) delete a.links[p.id].orcid;
      p.orcid='';p.identityConfirmed=false;delete p.identitySource;
      (a.optOut??={})[p.id]=true;
      for(const job of a.jobs)if(job.profileId===p.id&&job.type!=='scientific'&&job.status==='En cola')job.status='Cancelada';
      emit(d,s,'Desvinculó identidad científica',p.name);break;
    }
    case 'workerClaim': {
      if(!s.internal)fail('Operación interna.',403);
      const a=autoState(d);
      if(a.settings.paused)return {};
      schedule(a,d);
      const job=a.jobs.find(x=>x.status==='En cola'&&Date.parse(x.due)<=Date.now());
      if(!job)return {};
      job.status='Procesando';job.attempts++;job.started=new Date().toISOString();
      return job.type==='folders'?{job,versions:a.folderVersions||{}}:{job,profile:matching(d.profiles,job.profileId)};
    }
    case 'workerComplete': {
      if(!s.internal)fail('Operación interna.',403);
      const a=autoState(d), job=matching(a.jobs,b.id), p=job.profileId?matching(d.profiles,job.profileId):null;
      if(job.status!=='Procesando'||p&&!working(p))return {};
      if(p&&job.type!=='scientific'&&a.optOut?.[p.id]){job.status='Cancelada';return {};}
      const result=job.type==='folders'?ingestDocuments(d,b.bundle.files||[],'folders'):applyDiscovery(d,job.profileId,b.bundle,job.type);
      if(job.type==='folders'){
        a.folderVersions={...a.folderVersions,...b.bundle.versions};
        result.errors.push(...(b.bundle.errors||[]));
      }
      job.runId=result.id;
      if(result.errors.length&&job.attempts<3){job.status='En cola';job.due=new Date(Date.now()+5000*2**job.attempts).toISOString();}
      else job.status=result.errors.length?'Error':'Finalizada';
      if(job.status!=='En cola')job.finished=new Date().toISOString();
      return result;
    }
    case 'profile':{
      can(s,'professional');
      const p=own(d,s), orcid=clean(b.orcid,19).toUpperCase();
      if(orcid&&!validOrcid(orcid)) fail('El identificador ORCID no es válido.');
      if(['name','title','department'].some(k=>b[k]!==undefined&&b[k]!==p[k]))fail('Los campos laborales se administran en Recursos Humanos.',403);
      if(p.orcid!==orcid&&p.identityConfirmed){p.identityConfirmed=false;delete p.identitySource;if(autoState(d).links[p.id])delete autoState(d).links[p.id].orcid;}
      if(orcid&&d.profiles.some(other=>other.id!==p.id&&other.orcid===orcid)) fail('El identificador ORCID ya está registrado.');
      Object.assign(p,{location:required(b.location,'la ubicación'),bio:clean(b.bio,1600),orcid,crops:array(b.crops).filter(c=>crops.includes(c)),na:array(b.na).filter(key=>key!=='basics'&&Object.hasOwn(weights,key)),updated:today()});
      emit(d,s,'Editó perfil',p.name);
      break;
    }
    case 'confirm':{
      can(s,'professional'); const p=own(d,s); p.confirmed=today(); emit(d,s,'Confirmó vigencia',p.name); break;
    }
    case 'record':{
      can(s,'professional');
      const p=own(d,s), kind=b.kind;
      if(!Object.hasOwn(sections,kind)||kind==='documents') fail('Categoría inválida.');
      const list=p.records[kind], old=b.id?matching(list,b.id):null;
      const r={id:old?.id||uuid(),title:kind==='projects'?'':required(b.title,'el título'),source:old?.source||'Manual',status:old?.status||states[0],date:today()};
      for(const key of ['level','organization','country','start','end','specialty','studyStatus','responsibilities','achievements','projectId','role','activities','contributions','kind','authors','journal','year','link','externalId','duration','modality','lastUsed','skillYears','relatedSkills','relatedCrops']) r[key]=clean(b[key],key==='link'?1000:500);
      r.current=b.current===true;
      if(b.date) r.date=clean(b.date,10);
      for(const key of ['start','end','date','lastUsed']) if(r[key]&&(!/^\d{4}-\d{2}-\d{2}$/.test(r[key])||Number.isNaN(Date.parse(r[key]))||new Date(r[key]).toISOString().slice(0,10)!==r[key])) fail('Fecha inválida.');
      if(r.start&&r.end&&r.start>r.end) fail('La fecha final debe ser posterior al inicio.');
      if(kind==='experience'&&(!r.start||(!r.current&&!r.end))) fail('Indica el inicio y el fin del cargo.');
      if(kind==='skills'){
        const resolved=resolveConcept(taxonomy(d),r.title);
        if(resolved.matches.length!==1||resolved.matches[0].level===1)fail('Selecciona una competencia inequívoca del catálogo.');
        r.originalTitle=b.title;r.title=resolved.matches[0].name;r.taxonomyId=resolved.matches[0].id;
      }
      if(['training','languages'].includes(kind)){
        Object.assign(r,{issued:clean(b.issued,10),examDate:clean(b.examDate,10),expires:clean(b.expires,10),credentialType:clean(b.credentialType),permanent:b.permanent===true,renewing:b.renewing===true});
        for(const k of ['issued','examDate','expires'])if(r[k]&&(!/^\d{4}-\d{2}-\d{2}$/.test(r[k])||Number.isNaN(Date.parse(r[k]))||new Date(r[k]).toISOString().slice(0,10)!==r[k]))fail('Fecha de vigencia inválida.');
        if((r.issued||r.examDate)&&r.expires&&r.expires<(r.issued||r.examDate))fail('El vencimiento precede a la emisión o evaluación.');
        if(old&&old.expires!==r.expires)r.renewals=[{previous:old.expires||'',date:today()},...(old.renewals||[])];else if(old?.renewals)r.renewals=old.renewals;
      }
      if(kind==='projects') matching(d.projects,r.projectId);
      if(kind==='publications'){
        r.doi=doi(b.doi);
        if (old?.doi && old.doi!==r.doi) r.source='Manual';
        if (b.crossref==='1' && doiPreviews.get(s)?.get(r.doi)>Date.now()) r.source='Crossref';
        if(r.doi&&!/^10\.\d{4,9}\/\S+$/.test(r.doi)) fail('El formato del DOI no es válido.');
        if(r.link&&!/^https?:\/\//i.test(r.link)) fail('Introduce un enlace HTTP o HTTPS.');
        if(r.year&&(!/^\d{4}$/.test(r.year)||Number(r.year)<1800||Number(r.year)>new Date().getFullYear()+1)) fail('Año de publicación inválido.');
        if(list.some(x=>x.id!==r.id&&((r.doi&&x.doi===r.doi)||(norm(x.title)===norm(r.title)&&String(x.year)===r.year)))) fail('La publicación ya existe en tu perfil.');
      }
      if(['skills','projects'].includes(kind)&&list.some(x=>x.id!==r.id&&(kind==='skills'?x.title===r.title:x.projectId===r.projectId))) fail('El vínculo ya existe.');
      if(old?.fileId) r.fileId=old.fileId;
      if(old?.origins){r.origins=old.origins;r.identityState=old.identityState;}
      if(kind==='publications')connectPublication(d,r);
      if(b.file){
        const checked=validateDocument(b.file.name,b.file.data,d.documentLimits);
        const mime={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg'}[checked.extension];
        if(!mime||mime!==b.file.mime)fail('La evidencia debe ser PDF, PNG o JPEG.');
        if(p.records.documents.some(doc=>doc.hash===checked.hash&&doc.id!==old?.fileId))fail('La evidencia ya está registrada.',409);
        const data=b.file.data;
        p.records.documents=p.records.documents.filter(doc=>doc.id!==r.fileId);
        r.fileId=uuid();
        p.records.documents.push({id:r.fileId,title:required(b.file.name,'el nombre del archivo'),mime,data,hash:checked.hash,validation:checked.status,recordId:r.id,kind,date:today()});
      }
      if(old?.validitySnapshot)r.validitySnapshot=old.validitySnapshot;
      const changed=old&&Object.keys(r).some(key=>!['status','date'].includes(key)&&String(old[key]??'')!==String(r[key]??''));
      if(b.file?.data||(changed&&[states[2],states[3]].includes(old.status))) {
        r.status=states[1];
        delete r.validitySnapshot;
        d.reviews.unshift({id:uuid(),profileId:p.id,recordId:r.id,actor:p.name,previous:old?.status||states[0],next:r.status,comment:'Registro enviado a revisión',date:new Date().toISOString()});
        notify(d,'hr','Nueva credencial para revisar de '+p.name+'.');
      }
      if(old) list[list.indexOf(old)]=r; else list.push(r);
      p.updated=today(); emit(d,s,old?'Editó registro':'Creó registro',r.title||r.projectId,sections[kind]);
      break;
    }
    case 'delete': {
      can(s,'professional'); const p=own(d,s);
      if(!Object.hasOwn(sections,b.kind)||b.kind==='documents') fail('Categoría inválida.');
      const list=p.records[b.kind], r=matching(list,b.id);
      list.splice(list.indexOf(r),1); p.records.documents=p.records.documents.filter(doc=>doc.recordId!==r.id);
      p.updated=today(); emit(d,s,'Eliminó registro',r.title||r.projectId); break;
    }
    case 'review':{
      can(s,'hr'); const p=matching(d.profiles,b.profileId);
      if(!Object.hasOwn(sections,b.kind)||b.kind==='documents') fail('Categoría inválida.');
      const r=matching(p.records[b.kind],b.id);
      if(r.status!==states[1]||![states[2],states[3]].includes(b.status)) fail('El registro debe estar pendiente de revisión.');
      if(b.status===states[2]&&!r.fileId) fail('Adjunta una evidencia antes de verificar la credencial.');
      const comment=b.status===states[3]?required(b.comment,'la observación'):clean(b.comment,500);
      d.reviews.unshift({id:uuid(),profileId:p.id,recordId:r.id,actor:roles[s.role],previous:r.status,next:b.status,comment,date:new Date().toISOString()});
      r.status=b.status;
      if(b.status===states[2]&&['training','languages'].includes(b.kind))r.validitySnapshot=credentialDates(r,d.validityRules);
      notify(d,p.id,r.title+': '+b.status+(comment?' · '+comment:''));
      emit(d,s,'Revisó credencial',r.title,b.status); break;
    }
    case 'project':{
      can(s,'coordinator','admin'); const old=b.id?matching(d.projects,b.id):null;
      if(!knownDepartments(d).includes(b.department)||!crops.includes(b.crop)||!['Activo','Finalizado'].includes(b.status)) fail('Selecciona un área, cultivo y estado válidos.');
      const project={id:old?.id||uuid(),start:clean(b.start,10),end:clean(b.end,10),name:required(b.name,'el nombre'),department:b.department,crop:b.crop,status:b.status,funding:clean(b.funding),location:clean(b.location),description:clean(b.description,1500)};
      if(d.projects.some(x=>x.id!==project.id&&norm(x.name)===norm(project.name))) fail('El proyecto institucional ya está registrado.');
      if(project.start&&Number.isNaN(Date.parse(project.start))||project.end&&Number.isNaN(Date.parse(project.end))||project.start&&project.end&&project.end<project.start)fail('Revisa las fechas del proyecto.');
      if(old) d.projects[d.projects.indexOf(old)]=project; else d.projects.push(project);
      if(old&&old.status!==project.status||old&&old.end!==project.end){
        const a=autoState(d);
        for(const p of d.profiles)for(const r of p.records.projects.filter(x=>x.projectId===project.id)){
          r.projectStatus=project.status;if(project.end)r.end=project.end;else if(old.end===r.end)delete r.end;
          a.events.unshift({id:uuid(),profileId:p.id,projectId:project.id,date:new Date().toISOString(),type:'Proyecto actualizado'});
          p.updated=today();
        }
      }
      emit(d,s,'Guardó proyecto',project.name); break;
    }
    case 'projectMember':{
      can(s,'coordinator','admin');
      const project=matching(d.projects,b.projectId), p=matching(current(d),b.profileId);
      if(p.records.projects.some(r=>r.projectId===project.id)) fail('El profesional ya está vinculado.');
      const participation={id:uuid(),title:'',projectId:project.id,role:required(b.role,'el rol'),date:today(),start:project.start,end:project.end,projectStatus:project.status,status:states[0]};
      noteProject(d,p,participation,project);p.records.projects.push(participation);
      p.updated=today(); emit(d,s,'Vinculó profesional',project.name,p.name); break;
    }
    case 'team':{
      can(s,'coordinator','admin'); const old=b.id?matching(d.teams,b.id):null;
      const requirements=[...new Set(array(b.requirements).map(v=>normaliseSkill(d,v)).filter(v=>taxonomy(d).some(x=>x.status==='Activo'&&x.level>1&&x.name===v)))];
      if(!requirements.length||!crops.includes(b.crop)) fail('Selecciona un cultivo y al menos una competencia.');
      const team={id:old?.id||uuid(),name:required(b.name,'el nombre'),description:clean(b.description,1500),certification:clean(b.certification),crop:b.crop,requirements,mandatory:[...new Set(array(b.mandatory).map(v=>normaliseSkill(d,v)).filter(v=>requirements.includes(v)))],minimumYears:Math.max(0,Math.min(60,Number(b.minimumYears)||0)),degree:degrees.includes(b.degree)?b.degree:'',members:old?.members||[],date:today()};
      if(old) d.teams[d.teams.indexOf(old)]=team; else d.teams.unshift(team);
      emit(d,s,'Guardó propuesta',team.name); return {id:team.id};
    }
    case 'members':{
      can(s,'coordinator','admin'); const team=matching(d.teams,b.id);
      team.members=array(b.members).filter(v=>d.profiles.some(p=>p.id===v&&available(p))); emit(d,s,'Actualizó integrantes',team.name); break;
    }
    case 'catalog':{
      can(s,'hr','admin'); const name=required(b.name,'la competencia');
      if(d.catalog.some(x=>norm(x)===norm(name))) fail('La competencia ya existe.');
      d.catalog.push(name); emit(d,s,'Agregó competencia',name); break;
    }
    case 'requestSkill':{
      can(s,'professional'); const name=required(b.name,'la competencia');
      if([...d.catalog,...d.requests.map(r=>r.name)].some(x=>norm(x)===norm(name))) fail('La competencia ya figura en el catálogo o en una solicitud.');
      d.requests.push({id:uuid(),name,profileId:s.profileId,date:today()}); notify(d,'hr','Solicitud de competencia: '+name); break;
    }
    case 'resolveSkill':{
      can(s,'hr','admin'); const r=matching(d.requests,b.id);
      if(b.approve===true&&!d.catalog.some(x=>norm(x)===norm(r.name))) d.catalog.push(r.name);
      d.requests=d.requests.filter(x=>x.id!==r.id);
      notify(d,r.profileId,r.name+(b.approve===true?' se incorporó al catálogo.':' fue descartada.'));
      emit(d,s,'Resolvió solicitud',r.name); break;
    }
    case 'settings':{
      can(s,'admin'); const days=Number(b.days);
      if(!Number.isInteger(days)||days<1||days>365) fail('El intervalo debe estar entre 1 y 365 días.');
      d.settings.reviewDays=days; emit(d,s,'Cambió intervalo de revisión',String(days)); break;
    }
    case 'remind':{
      can(s,'hr','admin'); const p=matching(current(d),b.id); notify(d,p.id,'Revisa tu perfil y confirma que sigue vigente.'); emit(d,s,'Solicitó actualización',p.name); break;
    }
    case 'read': d.notifications.filter(n=>n.to===userKey(s)).forEach(n=>{n.read=true;}); break;
    default:fail('Operación desconocida.',404);
  }
  return {ok:true};
}
function teamView(d,t){
  const all=teamProfiles(d), valid=p=>!t.certification||[...p.records.training,...p.records.languages].some(r=>r.status==='Verificado'&&norm(r.title).includes(norm(t.certification))&&['Vigente','Próximo a vencer'].includes(validity(r,today(),d.validityRules).status));
  const candidatesList=candidates(t,all,d.projects).map(x=>{const ok=valid(all.find(p=>p.id===x.id));return {...x,pending:ok?x.pending:[...x.pending,'Certificación vigente sin acreditar']};});
  const members=all.filter(p=>t.members.includes(p.id)), summary=coverage(t.requirements,members.filter(valid));
  return {...t,candidates:candidatesList,coverage:summary,credentialPending:members.filter(p=>!valid(p)).map(p=>p.name)};
}
function view(s){
  const profiles=(s.role==='hr'?db.profiles:current(db)).map(p=>{
    const out=safeProfile(p,s);
    out.records.documents=out.records.documents.map(({data,automationDocument,...doc})=>doc);
    return out;
  });
  const teams=['admin','coordinator'].includes(s.role)?db.teams.map(t=>teamView(db,t)):[];
  return {session:s,skillOptions:taxonomy(db).filter(c=>c.status==='Activo'&&c.level>1).flatMap(c=>[c.name,...c.aliases]),employmentStates,validityRules:db.validityRules||defaultRules,validitySettings:db.validitySettings||reminderDays,documentLimits:{...defaultLimits,...db.documentLimits},crossrefEnabled,profiles,projects:db.projects,teams,catalog:db.catalog,departments:knownDepartments(db),crops,degrees,labels,states,settings:db.settings,notifications:db.notifications.filter(n=>n.to===userKey(s)),reviews:db.reviews.filter(r=>s.role==='hr'||r.profileId===s.profileId),requests:['hr','admin'].includes(s.role)?db.requests:[],audit:s.role==='admin'?db.audit.slice(0,50).map(({action,role,date})=>({action,role,date,subject:'Acción registrada',detail:''})):[]};
}
function report(s,url){
  const type=url.searchParams.get('type');
  if(type==='team'){
    can(s,'coordinator','admin'); const t=matching(db.teams,url.searchParams.get('id'));
    const members=teamProfiles(db).filter(p=>t.members.includes(p.id)), details=teamView(db,t), summary=details.coverage;
    return pdf('Propuesta de equipo',[t.name,t.description,'','Integrantes',...members.map(p=>p.name+' | '+p.title+' | '+years(p)+' años de experiencia registrada'),'','Cobertura registrada: '+summary.percent+'% | Verificada: '+summary.supported+'%','',...summary.rows.map(r=>r.value+' - '+(r.people.join(', ')||'Sin cobertura registrada')),'',details.credentialPending.length?'Certificación vigente sin acreditar: '+details.credentialPending.join(', '):'', 'Disponibilidad pendiente de confirmación.']);
  }
  if(type==='institution'){
    can(s,'hr','admin'); const p=current(db), automation=automationView(db).metrics;
    return pdf('Indicadores institucionales',[
      p.length+' perfiles · '+db.projects.filter(x=>x.status==='Activo').length+' proyectos activos',
      'Completitud promedio: '+Math.round(p.reduce((a,x)=>a+completion(x).percent,0)/Math.max(p.length,1))+'%',
      'Automatización: '+automation.created+' perfiles creados | '+automation.publications+' publicaciones incorporadas | '+automation.duplicates+' duplicados evitados',
      '',...degrees.map(l=>l+' | '+p.filter(x=>x.records.education.some(r=>r.level===l)).length),
      '',...db.catalog.map(k=>k+' | '+p.filter(x=>x.records.skills.some(r=>r.title===k)).length),
      '',...Object.entries(p.flatMap(x=>x.records.publications).reduce((a,x)=>(a[x.year]=(a[x.year]||0)+1,a),{})).map(([y,n])=>y+' | '+n+' publicaciones')]);
  }
  const p=matching(db.profiles,url.searchParams.get('id')||s.profileId);
  if(!canRead(p,s))fail('Solicita acceso a un CV autorizado.',403);
  const brief=type==='brief', focus=url.searchParams.getAll('skill');
  const lines=[p.name,p.title+' | '+p.department+' | '+p.location,years(p)+' años de experiencia registrada',p.bio,p.orcid?'ORCID: '+p.orcid:'',p.crops.length?'Cultivos: '+p.crops.join(', '):'',''];
  for(const key of ['education','experience','skills','projects','publications','training','languages']){
    const list=p.records[key].filter(r=>!focus.length||key==='education'||key==='languages'||focus.some(skill=>[r.title,...String(r.relatedSkills||'').split(',').map(x=>x.trim())].includes(skill)));
    if(brief&&!['education','experience','skills','projects','publications'].includes(key)) continue;
    lines.push(labels[key],...(brief?list.slice(0,2):list).flatMap(r=>{
      const project=db.projects.find(x=>x.id===r.projectId);
      const line=[r.title||project?.name,r.level,r.organization,r.role,r.year,r.start||(r.year?'':r.date),r.end,r.doi].filter(Boolean).join(' | ');
      if(brief)return [line];
      const extras=[r.specialty,r.country,r.studyStatus,r.responsibilities,r.achievements,r.relatedSkills,r.relatedCrops,r.activities,r.contributions,r.authors,r.journal,r.duration,r.modality,r.link].filter(Boolean);
      return [line,...extras.map(value=>'    '+value)];
    }),'');
  }
  return pdf(brief?'Ficha profesional':focus.length?'CV para convocatoria':'Currículum profesional',lines);
}
const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try{
    const url=new URL(req.url,'http://localhost');
    const path=url.pathname;
    const token=req.headers.cookie?.match(/(?:^|; )talent_demo=([a-f0-9-]+)/)?.[1];
    const s=sessions.get(token);
    if(s?.role==='professional'&&!working(own(db,s)))fail('El acceso laboral está suspendido.',403);
    if(req.method==='GET'&&Object.hasOwn(staticFiles,path)){
      const [name,mime]=staticFiles[path]; res.setHeader('Content-Type',mime+'; charset=utf-8'); return res.end(await readFile(join(root,'public',name)));
    }
    if(req.method==='POST'){
      if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host) fail('Origen no permitido.',403);
      if(!req.headers['content-type']?.startsWith('application/json')) fail('Formato de solicitud inválido.',415);
    }
    if(req.method==='GET'&&path==='/api/session') return send(200,{session:s||null,roles});
    if(req.method==='POST'&&path==='/api/logout'){
      sessions.delete(token); res.setHeader('Set-Cookie','talent_demo=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); return send(200,{ok:true});
    }
    if(req.method==='POST'&&['/api/login','/api/command','/api/roster-preview','/api/agrovoc','/api/cv-preview'].includes(path)){
      if(path!=='/api/login'&&!s) fail('Inicia sesión.',401);
      let raw='', received=0;
      req.setEncoding('utf8');
      for await(const chunk of req){received+=Buffer.byteLength(chunk);if(received>71_000_000)fail('Solicitud demasiado grande.',413);raw+=chunk;}
      let body;
      try{body=JSON.parse(raw);}catch{fail('Solicitud inválida.');}
      if(!body||typeof body!=='object'||Array.isArray(body)) fail('Solicitud inválida.');
      if(path==='/api/login'){
        if(!Object.hasOwn(roles,body.role)) fail('Selecciona una cuenta de demostración.');
        if(body.role==='professional'&&!working(db.profiles[0]))fail('El acceso laboral está suspendido.',403);
        const key=uuid(); sessions.delete(token);
        const session={role:body.role,label:roles[body.role],profileId:body.role==='professional'?db.profiles[0].id:null,name:body.role==='professional'?db.profiles[0].name:roles[body.role]};
        sessions.set(key,session);
        res.setHeader('Set-Cookie','talent_demo='+key+'; HttpOnly; SameSite=Strict; Path=/');
        return send(200,{session});
      }
      if(path==='/api/agrovoc'){
        can(s,'hr','admin');
        if(!agrovocTerms.includes(body.term))fail('Término inválido.');
        const recent=db.taxonomy?.agrovoc?.[body.term];
        if(recent&&Date.now()-Date.parse(recent.checkedAt)<60000)return send(200,recent);
        let result;
        try{result=await fetchAgrovoc(body.term);}catch{fail('AGROVOC no está disponible. Se conserva la caché local.',502);}
        await dispatch(system,{op:'agrovocStore',result});return send(200,result);
      }
      if(path==='/api/cv-preview'){
        can(s,'professional','hr');
        const p=s.role==='professional'?own(db,s):matching(db.profiles,body.profileId);
        const text=body.file?(validateDocument(body.file.name,body.file.data,db.documentLimits),readOpportunity(body.file)):clean(body.text,14000);
        if(!text)fail('Introduce los requisitos en texto o carga un documento compatible.');
        const matrix=assess(db,p,requirements(db,text),today());
        const content=draft(db,p,matrix,body.template,body.language);
        cvPreviews.set(s,{profileId:p.id,body:content});
        return send(200,{text,matrix,body:content});
      }
      if(path==='/api/roster-preview'){
        can(s,'hr');
        const previous=previews.get(s);
        const file=body.file||((previous?.id===body.preview&&Date.now()<previous.expires)?previous.file:null);
        if(!file)fail('Selecciona una planilla.');
        validateDocument(file.name,file.data,db.documentLimits);
        const result=previewRoster(db,file,body.mapping), id=uuid();
        previews.set(s,{id,file,expires:Date.now()+30*60_000});
        return send(200,{id,...result,labels:fieldLabels});
      }
      return send(200,await dispatch(s,body));
    }
    if(!s) fail('Inicia sesión.',401);
    if(req.method==='GET'&&path==='/api/view') return send(200,view(s));
    if(req.method==='GET'&&path==='/api/taxonomy'){
      const population=s.role==='hr'&&url.searchParams.get('history')==='1'?db.profiles.filter(p=>!working(p)):current(db), concepts=taxonomy(db);
      return send(200,{metrics:s.role==='hr'?{pending:(db.automation?.reviews||[]).filter(r=>r.kind==='skills'&&r.status==='Pendiente').length,unclassified:population.reduce((n,p)=>n+p.records.skills.filter(r=>resolveConcept(concepts,r.title).matches.length!==1).length,0),fusions:(db.taxonomy?.history||[]).filter(r=>r.action==='Fusión').length}:null,concepts:mapCounts(db,population.map(p=>safeProfile(p,s))),history:db.taxonomy?.history?.slice(0,30)||[],agrovoc:agrovocCache(db)});
    }
    if(req.method==='GET'&&path==='/api/governance'){
      can(s,'hr','professional','coordinator','admin');
      const access=(db.accessRequests||[]).filter(a=>s.role==='hr'||s.profileId===a.profileId||s.role==='coordinator'&&a.requester===userKey(s)).map(a=>({...a,profileName:matching(db.profiles,a.profileId).name}));
      return send(200,{access,documents:s.role==='hr'?(db.documentLog||[]).slice(0,100):[],audit:s.role==='hr'?(db.privateAudit||[]).slice(0,50):[],cvs:(db.cvs||[]).filter(cv=>canRead(matching(db.profiles,cv.profileId),s)).slice(0,50)});
    }
    if(req.method==='GET'&&path==='/api/cv-export'){
      const cv=matching(db.cvs||[],url.searchParams.get('id')), p=matching(db.profiles,cv.profileId);
      if(!canRead(p,s))fail('No tienes autorización para exportar este CV.',403);
      const version=cv.versions[Number(url.searchParams.get('version')||0)];
      if(!version)fail('Versión inexistente.',404);
      const word=url.searchParams.get('format')==='docx';
      await dispatch(system,{op:'accessAudit',actor:userKey(s),action:word?'Exportó DOCX':'Exportó PDF',target:cv.id});
      const buffer=word?docx(version.body):pdf(cv.title,version.body.replace(/^#{1,2} /gm,'').split('\n'));
      res.writeHead(200,{'Content-Type':word?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/pdf','Content-Disposition':'attachment; filename="TalentHub-CV.'+(word?'docx':'pdf')+'"'});
      return res.end(buffer);
    }
    if(req.method==='GET'&&path==='/api/shared-cv'){
      can(s,'coordinator');
      const a=matching(db.accessRequests||[],url.searchParams.get('id')), p=matching(db.profiles,a.profileId);
      if(a.requester!==userKey(s)||a.status!=='Aprobada'||a.expires<=Date.now()||!working(p))fail('La autorización no está vigente.',403);
      const summary=safeProfile(p,s);
      const buffer=pdf('Ficha profesional autorizada',[p.name,p.title,p.department,...summary.records.skills.map(x=>x.title),...summary.records.education.map(x=>x.title)]);
      await dispatch(system,{op:'accessAudit',actor:userKey(s),action:'Exportó ficha autorizada',target:a.id});
      res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="TalentHub-ficha.pdf"'});return res.end(buffer);
    }
    if(req.method==='GET'&&path==='/api/automation'){
      can(s,'hr');
      return send(200,{...automationView(db),science,folderEnabled:!!folderPath});
    }
    if(req.method==='GET'&&path.startsWith('/api/review-evidence/')){
      can(s,'hr');
      await dispatch(system,{op:'accessAudit',actor:userKey(s),action:'Consultó evidencia de revisión',target:path.split('/').at(-1)});
      const evidence=attachment(db,path.split('/').at(-1));
      if(!evidence)fail('Evidencia inexistente.',404);
      res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(evidence.name)});
      return res.end(Buffer.from(evidence.data,'base64'));
    }
    if(req.method==='GET'&&path==='/api/crossref'){
      can(s,'professional');
      if(!crossrefEnabled) fail('La consulta externa está deshabilitada.',404);
      const result=await lookupDoi(url.searchParams.get('doi'),process.env.TALENT_CROSSREF_CONTACT);
      const seen=doiPreviews.get(s)||new Map();
      if(seen.size>=30) seen.clear();
      seen.set(result.doi,Date.now()+15*60_000);
      doiPreviews.set(s,seen);
      return send(200,result);
    }
    if(req.method==='GET'&&path==='/api/directory'){
      const filters=Object.fromEntries(url.searchParams), people=current(db).map(p=>safeProfile(p,s));
      const semantic=filters.q?semanticSearch(db,people,filters.q):[];
      const list=semantic.length?directory(people,{...filters,q:''}).filter(p=>semantic.some(x=>x.id===p.id)).sort((a,b)=>semantic.findIndex(x=>x.id===a.id)-semantic.findIndex(x=>x.id===b.id)):directory(people,filters);
      const page=Math.max(1,Math.min(Math.ceil(list.length/8)||1,Math.trunc(Number(filters.page))||1));
      return send(200,{ids:list.slice((page-1)*8,page*8).map(p=>p.id),total:list.length,page,pages:Math.ceil(list.length/8)||1,matches:semantic.filter(x=>list.slice((page-1)*8,page*8).some(p=>p.id===x.id))});
    }
    if(req.method==='GET'&&path==='/api/report'){
      const buffer=report(s,url); await dispatch(system,{op:'accessAudit',actor:userKey(s),action:'Exportó reporte',target:url.searchParams.get('id')||url.searchParams.get('type')}); res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="TalentHub.pdf"'}); return res.end(buffer);
    }
    if(req.method==='GET'&&path==='/api/csv'){
      can(s,'hr');
      await dispatch(system,{op:'accessAudit',actor:userKey(s),action:'Exportó directorio',target:'directorio'});
      const cell=value=>'"'+String(value).replace(/^[=+@\-\t\r\n]/,"'$&").replaceAll('"','""')+'"';
      const csv=[['Nombre','Cargo','Área','Completitud','Experiencia'],...current(db).map(p=>[p.name,p.title,p.department,completion(p).percent,years(p)])].map(row=>row.map(cell).join(',')).join('\r\n');
      res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="directorio.csv"'}); return res.end('\uFEFF'+csv);
    }
    if(req.method==='GET'&&path.startsWith('/api/document/')){
      const p=matching(db.profiles,url.searchParams.get('profile'));
      if(!canRead(p,s))fail('Acceso denegado.',403);
      const doc=matching(p.records.documents,path.split('/').at(-1));
      if(url.searchParams.get('link')==='1'){
        for(const [key,item] of temporary)if(item.expires<=Date.now())temporary.delete(key);
        const key=uuid();temporary.set(key,{session:s,profile:p.id,document:doc.id,expires:Date.now()+120000});
        return send(200,{url:path+'?profile='+p.id+'&ticket='+key,expiresIn:120});
      }
      const key=url.searchParams.get('ticket');
      if(key){
        const holder=temporary.get(key);
        if(!holder||holder.session!==s||holder.profile!==p.id||holder.document!==doc.id||holder.expires<=Date.now())fail('El enlace temporal ha caducado o es inválido.',403);
        temporary.delete(key);
      }
      await dispatch(system,{op:'accessAudit',actor:userKey(s),action:'Descargó evidencia',target:doc.id});
      const content=doc.data||(doc.automationDocument&&db.automation?.documents?.[doc.automationDocument]?.data);
      if(!content)fail('Evidencia inexistente.',404);
      res.writeHead(200,{'Content-Type':doc.mime,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(doc.title)});
      return res.end(Buffer.from(content,'base64'));
    }
    fail('Recurso inexistente.',404);
  }catch(error){if(!error.status) console.error(error);send(error.status||500,{error:error.status?error.message:'No se pudo completar la operación.'});}
});
let activeWorker=false;
async function tick(){
  if(activeWorker||db.automation?.settings?.paused)return;
  const a=db.automation;
  if(!a&&!folderPath)return;
  const due=a?.jobs.some(j=>j.status==='En cola'&&Date.parse(j.due)<=Date.now());
  const minute=Math.floor(Date.now()/60000);
  if(!due&&tick.minute===minute)return;
  tick.minute=minute;
  activeWorker=true;
  try{
    const {job,profile,versions}=await dispatch(system,{op:'workerClaim'});
    if(!job)return;
    let bundle;
    if(job.type==='folders'){
      try{bundle=await readFolder(folderPath,versions);}
      catch{bundle={errors:['La carpeta autorizada no está disponible o no es válida']};}
    }else bundle=job.type==='scientific'?demoDiscovery(profile):science[job.type]?await scientificBundle(job.type,profile):{errors:['Conector desactivado']};
    await dispatch(system,{op:'workerComplete',id:job.id,bundle});
  }catch(error){console.error('AutoSync:',error.message);}
  finally{activeWorker=false;}
}
setInterval(tick,1200).unref();
const expiryTick=()=>dispatch(system,{op:'expiryTick'}).catch(error=>console.error(error.message));
setInterval(expiryTick,60000).unref();
void expiryTick();
server.listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('TalentHub demo: http://127.0.0.1:'+server.address().port));