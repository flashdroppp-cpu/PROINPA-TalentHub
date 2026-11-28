import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import { pdf } from '../pdf.mjs';

function zip(entries){
 const records=[], directory=[]; let offset=0;
 for(const [path,text] of Object.entries(entries)){
  const name=Buffer.from(path), data=Buffer.from(text);
  const header=Buffer.alloc(30), central=Buffer.alloc(46), checksum=crc32(data);
  header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt32LE(checksum,14);
  header.writeUInt32LE(data.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(name.length,26);
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);
  central.writeUInt32LE(checksum,16);central.writeUInt32LE(data.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);
  records.push(header,name,data);directory.push(central,name);offset+=header.length+name.length+data.length;
 }
 const end=Buffer.alloc(22), length=directory.reduce((n,b)=>n+b.length,0);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(directory.length/2,8);end.writeUInt16LE(directory.length/2,10);
 end.writeUInt32LE(length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...records,...directory,end]);
}
const target=join(import.meta.dirname,'automation');
mkdirSync(target,{recursive:true});
const save=(name,data)=>writeFileSync(join(target,name),data);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const people=['Ana Ventor Luz','Ana Ventor Luz','Celina Risco Sur','Nicolás Loma Valle','Mara Senda Prado','Iván Peña Norte','Leo Talar Río','Lía Arce Litoral','Damián Mora Sol','Rosa Monte Azul'];
const rows=[['Nombre completo','Correo institucional','Cargo','Área de trabajo','Identificador institucional','Ubicación laboral','Fecha de incorporación'],
 ...people.map((name,i)=>[name,'demo-'+(i+1)+'@proinpa.example','Especialista ficticio','Sanidad vegetal','DEMO-'+(i+1),'Cochabamba','2025-03-01'])];
const ns='http://schemas.openxmlformats.org';
save('trabajadores-ficticios.xlsx',zip({
 '[Content_Types].xml':`<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
 '_rels/.rels':`<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
 'xl/workbook.xml':`<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Trabajadores" sheetId="1" r:id="rId1"/></sheets></workbook>`,
 'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
 'xl/worksheets/sheet1.xml':`<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetData>${rows.map((row,i)=>`<row r="${i+1}">${row.map((value,j)=>`<c r="${'ABCDEFG'[j]}${i+1}" t="inlineStr"><is><t>${escape(value)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`
}));
save('trabajadores-ficticios.csv',rows.map(r=>r.join(',')).join('\r\n'));
save('asistentes-ficticios.csv','Nombre completo,Identificador institucional\nAna Ventor Luz,DEMO-1\nCelina Risco Sur,DEMO-3\nAna Ventor Luz,\n');
const positions='Company Name,Title,Description,Location,Started On,Finished On\nCentro de Ensayos Ficticio,Especialista de campo,Investigación participativa en papa,Cochabamba,Mar 2020,May 2024\n';
save('Positions.csv',positions);
save('linkedin-exportacion-ficticia.zip',zip({
 'Positions.csv':positions,
 'Education.csv':'School Name,Start Date,End Date,Notes,Degree Name,Activities\nUMSS,2016,2019,,Maestría ficticia en investigación,\n',
 'Skills.csv':'Name\nPlant Pathology\nControl biológico\n',
 'Languages.csv':'Name,Proficiency\nEspañol,Native\n',
 'Certifications.csv':'Name,Authority,Started On,Finished On\nCurso ficticio de ensayos,Centro Ficticio,Apr 2024,\n',
 'Messages.csv':'FROM,CONTENT\nExample,Entrada deliberadamente excluida\n'
}));
const cv=['Nombre completo: Celina Risco Sur','Identificador: DEMO-3','Competencia: Fitopatología','Experiencia: Investigadora agrícola | Unidad de Demostración | 2019-06-01 | 2025-06-01','Formación: Maestría experimental | UMSS | 2015 | 2018'];
save('cv-celina.docx',zip({
 '[Content_Types].xml':`<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
 '_rels/.rels':`<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
 'word/document.xml':`<w:document xmlns:w="${ns}/wordprocessingml/2006/main"><w:body>${cv.map(line=>`<w:p><w:r><w:t>${escape(line)}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`
}));
save('certificado-homonimia.pdf',pdf('Certificado ficticio',['Nombre completo: Ana Ventor Luz','Curso: Taller demostrativo de evaluación de papa | Centro Ficticio | 2025-03-12']));
save('cv-conflicto.txt','Nombre completo: Celina Risco Sur\nIdentificador: DEMO-1\nCompetencia: Manejo de suelos\n');