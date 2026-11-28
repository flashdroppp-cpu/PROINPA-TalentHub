import { randomUUID as id } from 'node:crypto';
export const roles = { professional:'Profesional', hr:'Recursos humanos', coordinator:'Coordinación', admin:'Administración' };
export const sections = { education:'Formación académica', experience:'Experiencia', skills:'Competencias', projects:'Proyectos', publications:'Publicaciones', training:'Capacitaciones', documents:'Documentos', languages:'Idiomas' };
export const states = ['Declarado','Pendiente de revisión','Verificado','Observado'];
export const weights = { basics:10, education:20, experience:15, skills:15, projects:15, publications:10, training:5, documents:5, languages:3, orcid:2 };
export const catalog = 'Fitopatología|Control biológico|Manejo de suelos|Biotecnología vegetal|Economía agrícola|Mejoramiento genético|Sistemas de riego|Producción agrícola|Estadística aplicada|Gestión de proyectos|Sistemas de información geográfica|Análisis financiero|Agroecología|Agrometeorología|Entomología|Microbiología|Genómica|Cultivo in vitro|Gestión de semillas|Manejo integrado de plagas|Sociología rural|Extensionismo|Agricultura familiar|Modelación climática|Agricultura de precisión|Teledetección|Fertilización|Conservación de suelo|Evaluación de impacto|Bioinformática|Inocuidad|Tecnología poscosecha|Gestión del agua|Econometría|Desarrollo rural|Comunicación científica|Diseño experimental|Sistemas alimentarios|Educación ambiental|Criopreservación avanzada'.split('|');
export const departments = 'Sanidad vegetal|Recursos genéticos|Agroecología|Suelos y agua|Economía rural|Biotecnología|Gestión institucional|Innovación territorial'.split('|');
export const crops = ['Papa','Quinua','Maíz','Haba','Trigo','Cañahua'];
export function norm(value) { return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim(); }
export function doi(value) { return norm(value).replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/,''); }
export function validOrcid(value) {
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(value)) return false;
  const digits=value.replaceAll('-','');
  const total=[...digits.slice(0,15)].reduce((sum,digit)=>(sum+Number(digit))*2,0);
  return '0123456789X'[(12-total%11)%11]===digits[15];
}
export const today = () => new Date().toISOString().slice(0,10);
export function completion(p) {
  const present = { basics:!!(p.name&&p.title&&p.department&&p.location&&p.bio), orcid:!!p.orcid };
  for (const key of Object.keys(sections)) present[key] = !!p.records[key]?.length;
  const entries = Object.entries(weights).filter(([key])=>!p.na.includes(key));
  const max = entries.reduce((n,[,weight])=>n+weight,0);
  return {percent:Math.round(entries.reduce((n,[key,weight])=>n+(present[key]?weight:0),0)/max*100), missing:entries.filter(([key])=>!present[key]).map(([key])=>key)};
}
export function years(p, now=today()) {
  const intervals=p.records.experience.map(r=>[Date.parse(r.start),Date.parse(r.current ? now : r.end)]).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>=a).sort((a,b)=>a[0]-b[0]);
  let end=-Infinity, elapsed=0;
  for (const [a,b] of intervals) { elapsed+=Math.max(0,b-Math.max(a,end)); end=Math.max(end,b); }
  return Math.floor(elapsed/31557600000);
}
export function coverage(requirements, profiles) {
  const rows=requirements.map(value=>({value, people:profiles.filter(p=>p.records.skills.some(r=>r.title===value)).map(p=>p.name), supported:profiles.some(p=>p.records.skills.some(r=>r.title===value&&r.status===states[2]))}));
  return {rows, percent:rows.length?Math.round(100*rows.filter(r=>r.people.length).length/rows.length):0, supported:rows.length?Math.round(100*rows.filter(r=>r.supported).length/rows.length):0};
}
export function candidates(team, profiles, projects=[]) {
  const matchingProjects=new Set(projects.filter(p=>p.crop===team.crop).map(p=>p.id));
  return profiles.map(p=>{
    const skills=p.records.skills.filter(r=>team.requirements.includes(r.title));
    const verified=skills.filter(r=>r.status===states[2]).length;
    const experience=years(p);
    const related=p.records.projects.filter(r=>matchingProjects.has(r.projectId)).length;
    const education=!team.degree || p.records.education.some(r=>r.level===team.degree);
    const pending=[];
    for(const required of team.mandatory) if(!skills.some(r=>r.title===required)) pending.push(required);
    if(!education) pending.push('Formación por confirmar');
    if(experience<team.minimumYears) pending.push('Experiencia por confirmar');
    return {id:p.id, name:p.name, skills:skills.map(r=>r.title), verified, experience, related, pending, score:skills.length*10+verified*3+Math.min(experience,15)+Math.min(related,5)*2};
  }).filter(p=>p.skills.length).sort((a,b)=>a.pending.length-b.pending.length||b.score-a.score||a.name.localeCompare(b.name,'es'));
}
export function directory(profiles, f={}) {
  return profiles.filter(p=>
    (!f.q||norm([p.name,p.title,p.department,p.location,...p.crops,...p.records.skills.map(r=>r.title)].join(' ')).includes(norm(f.q))) &&
    (!f.department||p.department===f.department) && (!f.crop||p.crops.includes(f.crop)) &&
    (!f.skill||p.records.skills.some(r=>r.title===f.skill)) && (!f.level||p.records.education.some(r=>r.level===f.level)) &&
    (!f.location||p.location===f.location) && (!f.experience||(p.years??years(p))>=Number(f.experience)) &&
    (!f.project||p.records.projects.some(r=>r.projectId===f.project)) && (!f.publications||p.records.publications.length>0) &&
    (!f.language||p.records.languages.some(r=>norm(r.title).includes(norm(f.language)))) &&
    (!f.verified||Object.values(p.records).some(rows=>rows.some(r=>r.status===states[2]))))
    .sort((a,b)=>f.order==='experience'?(b.years??years(b))-(a.years??years(a))||a.name.localeCompare(b.name,'es'):a.name.localeCompare(b.name,'es'));
}
export function seed() {
  const projects=Array.from({length:15},(_,i)=>({id:id(),name:i===0?'Producción sostenible de papa':`${['Evaluación participativa','Manejo agroecológico','Validación en campo','Innovación territorial'][i%4]} de ${crops[i%crops.length].toLowerCase()} · ${2023+Math.floor(i/4)}`,department:departments[i%8],crop:crops[i%6],status:i<10?'Activo':'Finalizado',funding:'Fondo experimental ficticio',location:['Cochabamba','La Paz','Oruro'][i%3],description:'Proyecto ficticio para evaluar metodologías y documentar capacidades en investigación agropecuaria.'}));
  const given='Valeria|Andrés|Elena|Matías|Lucía|Daniel|Paula|Gabriel|Camila|Bruno|Irene|Emilio|Julia|Diego|Alba|Hugo|Olivia|Nicolás|Rocío|Joaquín|Sofía|Tomás|Lara|Pablo|Noelia|Iván|Clara|León|Inés|Marco'.split('|');
  const records = (title, properties={})=>({id:id(),title,status:states[0],source:'Manual',date:'2025-06-12',...properties});
  const profiles=given.map((name,i)=>{
    const full=name+' '+['Quisara','Tarinel','Montaluz','Vilacanto','Riosenda','Churavia','Serraniel','Alvarisco','Cruzol','Llanovia'][i%10]+' '+['Nubal','Solería','Valdena'][Math.floor(i/10)];
    return {id:id(),name:full,title:i===0?'Investigadora en sanidad vegetal':['Especialista de investigación','Analista de campo','Coordinación técnica','Profesional de apoyo'][i%4],department:departments[i%8],location:['Cochabamba','La Paz','Oruro','Chuquisaca'][i%4],bio:i%7===6?'':'Trabajo en investigación aplicada y colaboración con equipos multidisciplinarios en sistemas agrícolas bolivianos.',crops:[crops[i%6],crops[(i+2)%6]],orcid:'',na:i%8===6?['publications','orcid']:[],updated:'2026-11-'+String(4+i%23).padStart(2,'0'),confirmed:'',records:{
      education:i%9===8?[]:[records('Ciencias agropecuarias',{level:['Maestría','Licenciatura','Doctorado','Técnico superior'][i%4],organization:'Instituto Andino de Estudios (ficticio)',country:'Bolivia',start:'2014-03-01',end:'2018-11-30',status:i%3===0?states[2]:states[0]})],
      experience:[records('Investigación aplicada',{start:`${2013+i%11}-02-01`,current:true,organization:'Centro experimental ficticio'})],
      skills:[...new Set([i%13,(i*3+2)%39,(i*7+5)%39])].map((n,j)=>records(catalog[n],{level:['Avanzado','Intermedio','Inicial'][j],status:(i+j)%4===0?states[2]:states[0]})),
      projects:[records('',{projectId:projects[i%15].id,role:i%3?'Investigación':'Coordinación técnica',start:'2024-04-01'})],
      publications:[1,2].map(n=>records(`Estudio demostrativo ${i+1}.${n} sobre ${crops[i%6].toLowerCase()}`,{kind:'Artículo',authors:full,journal:'Cuadernos demostrativos de agricultura',year:2022+(i+n)%5})),
      training:Array.from({length:i<20?2:1},(_,n)=>records(['Diseño de ensayos de campo','Análisis de datos regionales','Gestión de evidencias'][((i+n)%3)],{organization:'Programa ficticio de formación',duration:'24 horas',modality:'Virtual',status:i%6===0&&n===0?states[1]:states[0]})),
      documents:[],languages:[records('Español',{level:'Avanzado'})]
    }};
  });
  return {profiles,projects,teams:[],catalog:[...catalog],requests:[],notifications:[],reviews:[],audit:[],settings:{reviewDays:90}};
}