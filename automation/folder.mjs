import { lstat, open, readdir, realpath } from 'node:fs/promises';
import { constants } from 'node:fs';
import { isAbsolute, join, normalize } from 'node:path';

export async function readFolder(path, previous={}){
 if(!isAbsolute(path))throw Error('La carpeta autorizada requiere una ruta absoluta.');
 const info=await lstat(path), root=await realpath(path);
 if(!info.isDirectory()||info.isSymbolicLink()||normalize(root).toLowerCase()!==normalize(path).toLowerCase()){
  throw Error('La carpeta autorizada debe ser un directorio local sin vínculos.');
 }
 const entries=await readdir(root,{withFileTypes:true});
 const files=[],versions={},errors=[];
 let bytes=0;
 for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name,'es'))){
  if(files.length>=20)break;
  if(!entry.isFile()||!/\.(pdf|docx|xlsx|csv|txt|jpe?g|png)$/i.test(entry.name))continue;
  try{
   const candidate=join(root,entry.name);
   if(await realpath(candidate)!==candidate)continue;
   const handle=await open(candidate,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
   try {
    const stat=await handle.stat();
    if(!stat.isFile()||stat.size>5*1024*1024)continue;
    const version=[stat.size,stat.mtimeMs,stat.ctimeMs].join('|');
    if(previous[entry.name]===version)continue;
    const data=await handle.readFile();
    if(data.length>5*1024*1024)continue;
    if(bytes+data.length>12*1024*1024)break;
    bytes+=data.length;
    files.push({name:entry.name,data:data.toString('base64')});
    versions[entry.name]=version;
   } finally {await handle.close();}
  }catch{errors.push(entry.name+' · archivo no disponible');}
 }
 return {files,versions,errors};
}