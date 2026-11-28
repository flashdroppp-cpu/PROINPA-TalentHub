import { doi } from './domain.mjs';

export async function lookupDoi(value, contact, request=fetch) {
  const normalized=doi(value);
  if(!/^10\.\d{4,9}\/\S{1,240}$/.test(normalized)) throw Object.assign(Error('Introduce un DOI válido.'),{status:400});
  const url=new URL('https://api.crossref.org/works/'+encodeURIComponent(normalized));
  if(contact) url.searchParams.set('mailto',contact);
  let response, payload;
  try{
    response=await request(url,{signal:AbortSignal.timeout(6000),redirect:'error',headers:{Accept:'application/json'}});
    if(response.ok) payload=(await response.json()).message;
  }catch{
    throw Object.assign(Error('Crossref no está disponible. Puedes registrar la publicación manualmente.'),{status:502});
  }
  if(response.status===404) throw Object.assign(Error('DOI sin resultados en Crossref.'),{status:404});
  if(!response.ok||!payload) throw Object.assign(Error('Crossref no está disponible. Puedes registrar la publicación manualmente.'),{status:502});
  const string=value=>typeof value==='string'?value:'';
  const authors=Array.isArray(payload.author)?payload.author:[];
  const parts=(payload.published||payload.issued)?.['date-parts']?.[0]||[];
  return {
    doi:normalized,title:string(payload.title?.[0]),journal:string(payload['container-title']?.[0]),
    authors:authors.map(x=>[string(x?.given),string(x?.family)].filter(Boolean).join(' ')||string(x?.name)).filter(Boolean).join('; '),
    year:Number.isInteger(parts[0])?String(parts[0]):'', published:parts.map((value,i)=>String(value).padStart(i?2:4,'0')).join('-'),
    link:'https://doi.org/'+normalized, kind:({'journal-article':'Artículo','book-chapter':'Capítulo','proceedings-article':'Ponencia','book':'Libro'})[payload.type]||''
  };
}