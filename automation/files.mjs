import { inflateRawSync, inflateSync, crc32 } from 'node:zlib';
import { norm } from '../domain.mjs';

const fail=message=>{throw Object.assign(Error(message),{status:400});};
export function csv(text){
  const source=text.replace(/^\uFEFF/,'');
  const sample=source.split(/\r?\n/).find(line=>/[,;\t]/.test(line))||'';
  const separators=[',',';','\t'];
  const delimiter=separators.sort((a,b)=>sample.split(b).length-sample.split(a).length)[0];
  const rows=[]; let row=[], field='', quoted=false;
  const cell=()=>{row.push(field.trim());field='';};
  const line=()=>{cell();if(row.some(Boolean))rows.push(row);row=[];};
  for(let i=0;i<source.length;i++){
    const c=source[i];
    if(c==='"'&&(quoted||!field)){
      if(quoted&&source[i+1]==='"'){field+='"';i++;}else quoted=!quoted;
    }else if(!quoted&&c===delimiter)cell();
    else if(!quoted&&(c==='\r'||c==='\n')){line();if(c==='\r'&&source[i+1]==='\n')i++;}
    else field+=c;
  }
  if(quoted)fail('El CSV contiene una celda con comillas sin cerrar.');
  line();
  return rows;
}
export function unzip(buffer,allowed){
  const stop=Math.max(0,buffer.length-65557);
  let end=buffer.length-22;
  while(end>=stop&&buffer.readUInt32LE(end)!==0x06054b50)end--;
  if(end<stop)fail('Archivo ZIP inválido.');
  const count=buffer.readUInt16LE(end+10), result=new Map();
  if(count>2000)fail('El archivo contiene demasiadas entradas.');
  let index=buffer.readUInt32LE(end+16), total=0;
  for(let i=0;i<count;i++){
    if(index+46>end||buffer.readUInt32LE(index)!==0x02014b50)fail('Directorio ZIP inválido.');
    const flags=buffer.readUInt16LE(index+8), method=buffer.readUInt16LE(index+10);
    const checksum=buffer.readUInt32LE(index+16), packed=buffer.readUInt32LE(index+20), size=buffer.readUInt32LE(index+24);
    const nameLength=buffer.readUInt16LE(index+28), offset=buffer.readUInt32LE(index+42);
    const name=buffer.toString('utf8',index+46,index+46+nameLength);
    index+=46+nameLength+buffer.readUInt16LE(index+30)+buffer.readUInt16LE(index+32);
    if(!allowed(name))continue;
    if(flags&1)fail('Entrada ZIP protegida por contraseña.');
    total+=size;
    if(total>16_000_000||![0,8].includes(method)||offset+30>buffer.length||result.has(name))fail('Entrada comprimida no compatible.');
    if(buffer.readUInt32LE(offset)!==0x04034b50)fail('Entrada ZIP inválida.');
    const start=offset+30+buffer.readUInt16LE(offset+26)+buffer.readUInt16LE(offset+28);
    if(start+packed>buffer.length)fail('Entrada ZIP incompleta.');
    const content=buffer.subarray(start,start+packed);
    let decoded;
    try{decoded=method===0?content:inflateRawSync(content,{maxOutputLength:Math.max(1,size)});}catch{fail('No se pudo descomprimir el archivo.');}
    if(decoded.length!==size||crc32(decoded)!==checksum)fail('La verificación de integridad ZIP falló.');
    result.set(name,decoded.toString('utf8'));
  }
  return result;
}
const xml=s=>s.replace(/&(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[a-f\d]{1,6});/gi,x=>{
  const named={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"};
  const code=x[2]==='x'?parseInt(x.slice(3,-1),16):Number(x.slice(2,-1));
  return named[x]??(code>0&&code<=0x10ffff?String.fromCodePoint(code):'');
});
const texts=(s,tag='t')=>[...s.matchAll(new RegExp('<(?:w:)?'+tag+'(?=[ >])[^>]*>([^<]*)<\\/(?:w:)?'+tag+'>','g'))].map(x=>xml(x[1])).join('');
export function spreadsheet(buffer){
 const files=unzip(buffer,n=>/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(n));
 const sheet=files.get('xl/worksheets/sheet1.xml')||[...files.entries()].find(([n])=>n.includes('worksheets'))?.[1];
 if(!sheet)fail('El XLSX no contiene una hoja legible.');
 const strings=[...(files.get('xl/sharedStrings.xml')||'').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m=>texts(m[1]));
 return [...sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(([,body])=>{
   const row=[];
   for(const [,attrs,content] of body.matchAll(/<c\b([^>]*?)(?<!\/)>([\s\S]*?)<\/c>/g)){
      const address=attrs.match(/\br="([A-Z]{1,3})\d+"/)?.[1];
      const column=address?[...address].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1:row.length;
      if(column>100)continue;
      const value=xml(content.match(/<v>([^<]*)<\/v>/)?.[1]||'');
      row[column]=attrs.includes('t="s"')?strings[Number(value)]||'':attrs.includes('t="inlineStr"')?texts(content):value;
   }
   return Array.from(row,x=>x||'');
 }).filter(row=>row.some(Boolean));
}
export function fileData(file){
 const name=String(file?.name||'').split(/[\\/]/).at(-1).slice(0,150), data=file?.data;
 if(!name||typeof data!=='string'||data.length>69_905_068||!/^[a-z\d+/]+={0,2}$/i.test(data))fail('Selecciona un archivo válido de hasta 5 MB.');
 return {name,buffer:Buffer.from(data,'base64')};
}
export function table(file){
 const {name,buffer}=fileData(file);
 if(/\.xlsx$/i.test(name))return spreadsheet(buffer);
 if(/\.csv$/i.test(name))return csv(buffer.toString('utf8'));
 if(/\.json$/i.test(name)){
  let input;
  try{input=JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/,''));}catch{fail('JSON inválido.');}
  if(!Array.isArray(input)||!input.every(r=>r&&typeof r==='object'&&!Array.isArray(r)))fail('El JSON debe contener una lista de objetos.');
  const keys=[...new Set(input.flatMap(Object.keys))].slice(0,100);
  return [keys,...input.map(r=>keys.map(k=>typeof r[k]==='string'||typeof r[k]==='number'?String(r[k]):''))];
 }
 fail('Formato de planilla no compatible.');
}
export function linkedIn(file){
 const {name,buffer}=fileData(file);
 const fileType=n=>norm(n.split('/').at(-1)).match(/^(positions|education|skills|certifications|languages|projects)\.csv$/)?.[1];
 if(/\.zip$/i.test(name))return [...unzip(buffer,n=>!!fileType(n))].map(([path,body])=>[fileType(path),csv(body),path.split('/').at(-1)]);
 const type=fileType(name);
 return type?[[type,csv(buffer.toString('utf8')),name]]:[];
}
export function documentText(file){
 const {name,buffer}=fileData(file);
 if(/\.docx$/i.test(name)){
  const doc=unzip(buffer,n=>n==='word/document.xml').get('word/document.xml');
  if(!doc)fail('DOCX sin documento principal.');
  return [...doc.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)].map(m=>texts(m[1])).join('\n');
 }
 if(/\.pdf$/i.test(name)){
  const pdf=buffer.toString('latin1');
  if(!pdf.startsWith('%PDF-'))fail('PDF inválido.');
  const streams=[];
  let remaining=8*1024*1024;
  for(const match of pdf.matchAll(/<<((?:(?!>>)[\s\S]){0,1000})>>\s*stream\r?\n([\s\S]*?)\r?\nendstream/g)){
    if(remaining<=0||streams.length>=150)break;
    const [,dict,data]=match;
    if(!dict.includes('/Filter')){streams.push(data);remaining-=data.length;}
    else if(/\/Filter\s*\/FlateDecode\b/.test(dict)){
      try{
        const decoded=inflateSync(Buffer.from(data,'latin1'),{maxOutputLength:remaining}).toString('latin1');
        streams.push(decoded);remaining-=decoded.length;
      }catch{}
    }
  }
  const literal=s=>s.replace(/\\([0-7]{1,3}|[nrtbf()\\])/g,(_,c)=>/^[0-7]/.test(c)?String.fromCharCode(parseInt(c,8)):({n:'\n',r:'\r',t:'\t',b:'\b',f:'\f'})[c]||c);
  return streams.flatMap(stream=>[...stream.matchAll(/\(((?:\\.|[^()\\])*)\)\s*Tj\b|\[([^\]]*)\]\s*TJ\b/g)].map(m=>m[1]!==undefined?literal(m[1]):[...m[2].matchAll(/\(((?:\\.|[^()\\])*)\)/g)].map(x=>literal(x[1])).join(''))).join('\n');
 }
 if(/\.txt$/i.test(name))return buffer.toString('utf8');
 if(/\.(xlsx|csv)$/i.test(name))return table(file).map(r=>r.join(': ')).join('\n');
 fail('El documento necesita un formato textual compatible u OCR.');
}
export function isoDate(value){
 const s=String(value||'').trim();
 const month={jan:1,ene:1,feb:2,mar:3,apr:4,abr:4,may:5,jun:6,jul:7,aug:8,ago:8,sep:9,oct:10,nov:11,dec:12,dic:12};
 let m=s.match(/^([a-záéíóú]{3,})\s+(\d{4})$/i);
 if(m){const n=month[norm(m[1]).slice(0,3)];return n?m[2]+'-'+String(n).padStart(2,'0'):'';}
 m=s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/);
 if(m)return isoDate([m[3],m[2].padStart(2,'0'),m[1].padStart(2,'0')].join('-'));
 if(/^\d{5}(?:\.0+)?$/.test(s)&&Number(s)>20000&&Number(s)<80000)return new Date((Number(s)-25569)*86400000).toISOString().slice(0,10);
 if(!/^\d{4}(?:-(?:0[1-9]|1[012])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(s))return '';
 if(s.length===10&&(Number.isNaN(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s))return '';
 return s;
}