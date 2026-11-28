import { crc32 } from 'node:zlib';
import { norm, years } from '../domain.mjs';
import { mention, taxonomy, knowledge } from './taxonomy.mjs';
import { validity } from './credentials.mjs';
import { documentText } from '../automation/files.mjs';

export function requirements(db,text){
 const concepts=taxonomy(db);
 return text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,40).map(line=>{
  const q=norm(line), count=q.match(/(\d{1,2})\s+anos/);
  const desired=/deseable|preferible|opcional/.test(q);
  const ids=mention(concepts,line).map(c=>c.id);
  return {text:line,required:!desired,type:count?'years':/certifica|toefl/.test(q)&&/ingles|toefl/.test(q)?'english':/internacional/.test(q)?'international':/maestria|doctorado|licenciatura/.test(q)?'degree':ids.length?'concept':'review',years:Number(count?.[1]||0),ids};
 });
}
export const readOpportunity=file=>documentText(file);
export function assess(db,p,items,day){
 const concepts=taxonomy(db), evidence=knowledge(db,p,concepts);
 return items.map(r=>{
  const out=(state,proof='',source='')=>({...r,state,proof,source});
  if(r.type==='years'){
   const recorded=years(p,day);
   return out(recorded>=r.years?'Cumple':p.records.experience.length?'No cumple':'No verificable',recorded+' años sin superposición','Experiencia registrada');
  }
  if(r.type==='english'){
   const known=[...p.records.training,...p.records.languages].filter(x=>/toefl|ielts|certifica.*ingles/.test(norm(x.title)));
   const verified=known.find(x=>x.status==='Verificado'&&['Vigente','Próximo a vencer'].includes(validity(x,day,db.validityRules).status));
   if(verified)return out('Cumple',verified.title,verified.source);
   const expired=known.find(x=>validity(x,day,db.validityRules).status==='Vencido');
   if(expired)return out('No cumple',expired.title+' · Vencido',expired.source);
   return out('No verificable',known[0]?.title||'Sin certificación de inglés vigente acreditada',known[0]?.source||'');
  }
  if(r.type==='degree'){
   const rule=norm(r.text).match(/maestria|doctorado|licenciatura/)?.[0], x=p.records.education.find(x=>norm(x.level).includes(rule));
   return x?out(x.status==='Verificado'?'Cumple':'Cumple parcialmente',x.title,x.source):out('No verificable','Sin grado registrado');
  }
  if(r.type==='concept'){
   const results=r.ids.map(id=>evidence.find(x=>x.c.id===id&&x.state!=='Inferida'));
   const hits=results.filter(Boolean);
   if(hits.length)return out(hits.length===r.ids.length&&hits.every(x=>x.state==='Verificada')?'Cumple':'Cumple parcialmente',hits.map(x=>x.c.name+' · '+x.state).join(', '),hits.map(x=>x.r?.source||x.section).join(', '));
   return out('No verificable','Sin coincidencia específica acreditada');
  }
  return out('Requiere revisión','La evidencia o el ámbito del requisito necesita valoración.');
 });
}
export function draft(db,p,matrix,style='institutional',language='es'){
 const concepts=taxonomy(db), ids=new Set(matrix.flatMap(r=>r.ids));
 const en=language==='en', heading=(es,english)=>en?english:es;
 const selected=r=>mention(concepts,[r.title,r.role,r.responsibilities,r.activities,r.relatedSkills,db.projects.find(p=>p.id===r.projectId)?.name].filter(Boolean).join(' ')).some(c=>ids.has(c.id));
 const lines=(kind,limit,prioritise=true)=>{
  const records=p.records[kind];
  const matches=records.filter(selected);
  return (prioritise&&ids.size?matches:records).slice(0,limit).map(r=>[r.title||db.projects.find(x=>x.id===r.projectId)?.name,r.organization,r.role,r.start||r.year,r.end].filter(Boolean).join(' · '));
 };
 const blocks=[
 [heading('Formación','Education'),lines('education',style==='short'?2:6,false)],
 [heading('Experiencia','Experience'),lines('experience',10)],
 [heading('Competencias pertinentes','Relevant skills'),lines('skills',12)],
 [heading('Proyectos pertinentes','Relevant projects'),lines('projects',6)],
 [heading('Publicaciones pertinentes','Relevant publications'),lines('publications',style==='research'?12:5)],
 [heading('Idiomas','Languages'),lines('languages',4,false)]
 ];
 if(style==='research')blocks.unshift(blocks.splice(4,1)[0]);
 if(style==='professional')blocks.unshift(blocks.splice(1,1)[0]);
 return ['# '+p.name,p.title+' · '+p.department,...blocks.filter(([,lines])=>lines.length).flatMap(([label,lines])=>['','## '+label,...lines.map(x=>'- '+x)])].join('\n');
}
const escape=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function zip(files){
 const parts=[],index=[];let offset=0;
 for(const [path,text] of Object.entries(files)){
  const n=Buffer.from(path),d=Buffer.from(text),hash=crc32(d),l=Buffer.alloc(30),c=Buffer.alloc(46);
  l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt32LE(hash,14);l.writeUInt32LE(d.length,18);l.writeUInt32LE(d.length,22);l.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(hash,16);c.writeUInt32LE(d.length,20);c.writeUInt32LE(d.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  parts.push(l,n,d);index.push(c,n);offset+=l.length+n.length+d.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(index.length/2,8);end.writeUInt16LE(index.length/2,10);end.writeUInt32LE(index.reduce((n,b)=>n+b.length,0),12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...parts,...index,end]);
}
const runs=s=>s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__)/g).filter(Boolean).map(x=>{
 const prop=x.startsWith('**')?'<w:b/>':x.startsWith('__')?'<w:u w:val="single"/>':x.startsWith('*')?'<w:i/>':'';
 const trim=x.startsWith('**')||x.startsWith('__')?2:x.startsWith('*')?1:0;
 return '<w:r>'+(prop?'<w:rPr>'+prop+'</w:rPr>':'')+'<w:t xml:space="preserve">'+escape(trim?x.slice(trim,-trim):x)+'</w:t></w:r>';
}).join('');
function paragraph(s,head=0){
 return '<w:p>'+(head?'<w:pPr><w:outlineLvl w:val="'+(head-1)+'"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="'+(head===1?40:28)+'"/></w:rPr><w:t>'+escape(s)+'</w:t></w:r>':runs(s))+'</w:p>';
}
export function docx(body){
 const xml=[];
 let table=[];
 const flush=()=>{if(table.length){xml.push('<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>'+table+'</w:tbl>');table=[];}};
 for(const line of body.split('\n')){
  if(/^\|.*\|$/.test(line)){table.push('<w:tr>'+line.slice(1,-1).split('|').map(cell=>'<w:tc>'+paragraph(cell.trim())+'</w:tc>').join('')+'</w:tr>');continue;}
  flush();
  if(line==='[salto]')xml.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  else if(/^#{1,2} /.test(line))xml.push(paragraph(line.replace(/^#+ /,''),line.startsWith('##')?2:1));
  else xml.push(paragraph(line.replace(/^- /,'• ')));
 }
 flush();
 const ns='http://schemas.openxmlformats.org';
 return zip({
 '[Content_Types].xml':'<Types xmlns="'+ns+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="'+ns+'/package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':'<w:document xmlns:w="'+ns+'/wordprocessingml/2006/main"><w:body>'+xml.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000"/></w:sectPr></w:body></w:document>'
 });
}