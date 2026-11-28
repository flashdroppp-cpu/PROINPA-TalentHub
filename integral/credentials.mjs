import { isoDate } from '../automation/files.mjs';
export const reminderDays=[90,60,30,15,7,0];
export const defaultRules=[{id:'toefl-ibt',title:'TOEFL iBT',issuer:'ETS',months:24,base:'examDate',source:'https://www.ets.org/toefl/test-takers/ibt/faq/score-reports.html',checked:'2026-11-28',approved:true,version:1}];
const full=value=>isoDate(value).length===10?isoDate(value):'';
function addMonths(date,months){
 const [y,m,d]=date.split('-').map(Number);
 const last=new Date(Date.UTC(y,m+months,0)).getUTCDate();
 return new Date(Date.UTC(y,m-1+months,Math.min(d,last))).toISOString().slice(0,10);
}
export function credentialDates(record,rules=defaultRules){
 if(record.status==='Verificado'&&record.validitySnapshot)return record.validitySnapshot;
 const explicit=full(record.expires);
 if(explicit)return {expires:explicit,origin:'Fecha explícita'};
 if(record.permanent===true)return {expires:'',origin:'Sin vencimiento'};
 const rule=rules.find(x=>x.approved&&record.credentialType===x.id), base=rule&&full(record[rule.base]);
 return base?{expires:addMonths(base,rule.months),origin:rule.title+' v'+rule.version}:{expires:'',origin:'Vigencia desconocida'};
}
export function validity(record,day,rules){
 const result=credentialDates(record,rules);
 const remaining=result.expires?Math.round((Date.parse(result.expires)-Date.parse(day))/86400000):null;
 const status=record.renewing?'En renovación':remaining===null?result.origin:remaining<0?'Vencido':remaining<=90?'Próximo a vencer':'Vigente';
 return {...result,status,remaining};
}
export const working=p=>!['Desvinculado','Archivado'].includes(p.employment||'Activo');
export const available=p=>working(p)&&(p.employment||'Activo')==='Activo';
export function reminders(db,day,makeId){
 const days=db.validitySettings||reminderDays;
 let count=0;
 for(const p of db.profiles.filter(working))for(const r of [...p.records.training,...p.records.languages]){
  const v=validity(r,day,db.validityRules);
  if(!days.includes(v.remaining)||r.renewing)continue;
  const key=[p.id,r.id,v.expires,v.remaining].join('|');
  if(db.notifications.some(n=>n.key===key))continue;
  db.notifications.unshift({key,id:makeId(),to:p.id,message:r.title+' · vence el '+v.expires,date:day,read:false});count++;
 }
 return count;
}