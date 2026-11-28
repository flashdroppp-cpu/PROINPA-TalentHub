import { createHash } from 'node:crypto';
import { unzip } from '../automation/files.mjs';
export const limits={pdf:25,docx:15,xlsx:15,jpg:10,png:10,zip:50,csv:5,json:5,txt:5};
function reject(status,message){throw Object.assign(Error(message),{status:400,documentStatus:status});}
export function validateDocument(name,data,configured={}){
 const extension=String(name||'').toLowerCase().split('.').at(-1).replace(/^jpeg$/,'jpg');
 if(!Object.hasOwn(limits,extension))reject('Formato incompatible','El formato no está admitido.');
 if(typeof data!=='string'||!data.length)reject('Vacío','El archivo está vacío.');
 const cap=(configured[extension]||limits[extension])*1024*1024;
 if(data.length>Math.ceil(cap/3)*4)reject('Demasiado pesado','El archivo supera el límite configurado.');
 if(!/^(?:[a-z\d+/]{4})*(?:[a-z\d+/]{2}==|[a-z\d+/]{3}=)?$/i.test(data))reject('Corrupto','El contenido recibido no es válido.');
 const bytes=Buffer.from(data,'base64');
 if(!bytes.length)reject('Vacío','El archivo está vacío.');
 if(bytes.length>cap)reject('Demasiado pesado','El archivo supera el límite configurado.');
 let scanned=false;
 const invalid=()=>reject('Formato incompatible','El contenido real no coincide con la extensión.');
 if(extension==='pdf'){
  const pdf=bytes.toString('latin1');
  if(!/^%PDF-\d/.test(pdf))invalid();
  const xref=Number(pdf.match(/startxref\s+(\d+)\s+%%EOF\s*$/)?.[1]);
  if(!Number.isSafeInteger(xref)||xref<8||xref>=bytes.length||!(/^(?:xref\b|\d+\s+\d+\s+obj\b)/.test(pdf.slice(xref,xref+50))))reject('Corrupto','El PDF está incompleto o dañado.');
  if(/\/Encrypt\b/.test(pdf))reject('Protegido por contraseña','El PDF está protegido.');
  if(/\/(?:JavaScript|JS|Launch|EmbeddedFile|RichMedia|OpenAction|AA)\b/.test(pdf))reject('Sospechoso','El PDF contiene acciones o adjuntos activos.');
  const pages=(pdf.match(/\/Type\s*\/Page\b/g)||[]).length;
  if(pages>200)reject('Demasiado pesado','El PDF supera 200 páginas.');
  scanned=/\/Subtype\s*\/Image\b/.test(pdf)&&!/\bT[Jj]\b/.test(pdf);
 }else if(extension==='png'||extension==='jpg'){
  let width=0,height=0;
  if(extension==='png'){
   if(!bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))invalid();
   if(bytes.length<45||bytes.toString('ascii',12,16)!=='IHDR'||bytes.toString('ascii',bytes.length-8,bytes.length-4)!=='IEND')reject('Corrupto','Imagen PNG incompleta.');
   width=bytes.readUInt32BE(16);height=bytes.readUInt32BE(20);
   let i=8, image=false;
   while(i+12<=bytes.length){const length=bytes.readUInt32BE(i);if(i+12+length>bytes.length)reject('Corrupto','Bloque PNG incompleto.');image ||= bytes.toString('ascii',i+4,i+8)==='IDAT'&&length>0;i+=12+length;}
   if(i!==bytes.length||!image)reject('Corrupto','PNG sin contenido de imagen.');
  }else{
   if(!bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex')))invalid();
   if(!bytes.subarray(-2).equals(Buffer.from('ffd9','hex')))reject('Corrupto','Imagen JPEG incompleta.');
   for(let i=2;i+9<bytes.length&&bytes[i]===255;){
    const marker=bytes[i+1];if(marker===255){i++;continue;}
    if(marker===218||marker===217)break;
    const size=bytes.readUInt16BE(i+2);if(size<2||i+2+size>bytes.length)break;
    if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){height=bytes.readUInt16BE(i+5);width=bytes.readUInt16BE(i+7);break;}
    i+=2+size;
   }
  }
  if(width<200||height<200)reject('Ilegible','La imagen requiere una resolución mínima de 200 × 200.');
  if(width*height>45_000_000)reject('Demasiado pesado','La imagen supera las dimensiones permitidas.');
  scanned=true;
 }else if(['docx','xlsx','zip'].includes(extension)){
  if(!bytes.subarray(0,4).equals(Buffer.from('504b0304','hex')))invalid();
  try{
   const entries=unzip(bytes,n=>{
    if(/(?:^|[\/\\])\.\.(?:[\/\\]|$)|^[\/\\]|\.(?:exe|dll|ps1|bat|js|vbs|scr|com|lnk|docm|xlsm|zip|7z|jar)$|vbaProject|activeX|embeddings/i.test(n))reject('Sospechoso','El archivo contiene entradas activas o rutas no autorizadas.');
    return true;
   });
   if(extension!=='zip'&&!entries.has(extension==='docx'?'word/document.xml':'xl/workbook.xml'))invalid();
  }catch(error){if(error.documentStatus)throw error;reject(/protegida/i.test(error.message)?'Protegido por contraseña':'Corrupto',error.message);}
 }else{
  const decoded=bytes.toString('utf8');
  if(decoded.includes('\uFFFD')||decoded.includes('\0'))invalid();
  if(!decoded.replace(/^\uFEFF/,'').trim())reject('Vacío','El documento no contiene texto.');
 }
 return {bytes,extension,hash:createHash('sha256').update(bytes).digest('hex'),scanned,status:scanned?'Pendiente de OCR':'Válido'};
}