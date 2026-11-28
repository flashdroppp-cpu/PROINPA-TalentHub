const $=s=>document.querySelector(s);
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles={professional:'Profesional',hr:'Recursos humanos',coordinator:'Coordinación',admin:'Administración'};
const menu={home:'Inicio',profile:'Mi perfil',directory:'Directorio de talento',map:'Mapa de capacidades',projects:'Proyectos',teams:'Conformación de equipos',reports:'Reportes',notifications:'Notificaciones',admin:'Administración',settings:'Configuración',automation:'Automatización',exceptions:'Bandeja de revisión',taxonomy:'Taxonomía',governance:'Accesos y documentos',cv:'CV para convocatorias'};
const paths=['M3 10l9-7 9 7v10H3z M9 20v-6h6v6','M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M22 21v-2a4 4 0 0 0-3-4','M12 7v5m-6 5v-5h12v5 M9 2h6v5H9z M3 17h6v5H3z M15 17h6v5h-6z','M3 6h7l2 2h9v13H3z','M3 3v18h18 M8 16v-5m5 5V6m5 10v-8','M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4','M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M9 12l2 2 4-4','M4 20C6 9 15 9 20 4c1 9-2 14-10 14H7 M4 20l10-8'];
const ico=(n)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
const logo=()=>`<span class="logo">${ico(8)}</span>`;
let d, screen='home', pid='', tab='summary', filters={}, results, layout='cards', skill='', mapMode='graph', team='', pf={}, message='', generation=0;
const me=()=>d.profiles.find(p=>p.id===d.session.profileId);
const role=(...r)=>r.includes(d.session.role);
const profile=id=>d.profiles.find(p=>p.id===id);
const project=id=>d.projects.find(p=>p.id===id);
const entries=Object.entries;
const query=o=>new URLSearchParams(o).toString();
const btn=(label,action,cls='')=>`<button type="button" class="button ${cls}" data-act="${E(action)}">${E(label)}</button>`;
const href=(label,link)=>`<a class="button" href="${E(link)}">${E(label)}</a>`;
const tag=(label,cls='')=>`<span class="tag ${cls}">${E(label)}</span>`;
const status=s=>tag(s,s==='Verificado'?'green':s==='Observado'?'red':s==='Pendiente de revisión'?'amber':'');
const tags=values=>`<div class="tags">${values.map(x=>tag(x,'green')).join('')}</div>`;
const avatar=(p,large=false)=>`<span class="avatar ${large?'large':''}">${E(p.name.split(' ').slice(0,2).map(x=>x[0]).join(''))}</span>`;
const heading=(label,title,desc='',action='')=>`<header class="page-heading"><div><div class="eyebrow">${E(label)}</div><h1>${E(title)}</h1><p>${E(desc)}</p></div>${action}</header>`;
const panel=(title,body,action='')=>`<section class="panel"><div class="panel-heading"><h2>${E(title)}</h2>${action}</div>${body}</section>`;
const empty=text=>`<div class="empty">${ico(4)}<p>${E(text)}</p></div>`;
const row=(title,text,actions='')=>`<article class="row"><div><h3>${E(title)}</h3><p>${E(text)}</p></div><div class="actions">${actions}</div></article>`;
const metric=(label,value,detail,n)=>`<article class="metric"><div>${E(label)}<span>${ico(n)}</span></div><strong>${E(value)}</strong><small>${E(detail)}</small></article>`;
const progress=(value,label)=>`<progress max="100" value="${value}" aria-label="${E(label)}"></progress>`;
const text=(key,label,v='',type='text',required=false)=>`<label>${E(label)}<input name="${key}" value="${E(v)}" type="${type}" ${required?'required':''}></label>`;
const hidden=(k,v)=>`<input type="hidden" name="${k}" value="${E(v)}">`;
const area=(key,label,v='')=>`<label class="wide">${E(label)}<textarea name="${key}" rows="3">${E(v)}</textarea></label>`;
const select=(key,label,list,v='',first='Seleccionar',required=false)=>`<label>${E(label)}<select name="${key}" ${required?'required':''}><option value="">${E(first)}</option>${list.map(x=>{const [id,name]=Array.isArray(x)?x:[x,x];return `<option value="${E(id)}" ${id===v?'selected':''}>${E(name)}</option>`;}).join('')}</select></label>`;
const check=(k,v,label,checked=false)=>`<label class="check"><input type="checkbox" name="${k}" value="${E(v)}" ${checked?'checked':''}> ${E(label)}</label>`;
const checks=(k,label,list,chosen=[])=>`<fieldset class="wide"><legend>${E(label)}</legend><div class="checks">${list.map(x=>Array.isArray(x)?check(k,x[0],x[1],chosen.includes(x[0])):check(k,x,x,chosen.includes(x))).join('')}</div></fieldset>`;
const form=(key,body,label='Guardar')=>`<form data-form="${key}" class="form-grid">${body}<div class="wide actions"><button class="button primary">${label}</button></div><p class="status wide" role="alert"></p></form>`;
const doc=(p,id)=>btn('Descargar evidencia','secureDoc|'+p.id+'|'+id);
const date=value=>value?new Intl.DateTimeFormat('es-BO',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value)):'Sin registrar';
async function api(path,body){
 const r=await fetch('/api/'+path,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await r.json();
 if(!r.ok)throw Error(result.error);
 return result;
}
async function refresh(){d=await api('view');}
const accounts=()=>entries(roles).map(([k,n])=>btn(n,'login|'+k,k==='professional'?'primary':'')).join('');
function login(){ $('#app').innerHTML=`<main class="login"><section class="login-art">${logo()}<div class="eyebrow">TALENTO E INVESTIGACIÓN</div><h1>PROINPA<br>TalentHub</h1><p>El profesional realiza su trabajo. TalentHub descubre, organiza y mantiene actualizada su trayectoria profesional.</p><div class="field-art" aria-hidden="true"></div></section><section class="login-panel"><div class="eyebrow">ENTORNO DE DEMOSTRACIÓN</div><h2>Selecciona una cuenta</h2><p>Explora con datos ficticios y acceso simulado por rol.</p><div class="stack">${accounts()}</div><p class="status" role="alert"></p></section></main>`;}
function allowed(k){return k==='profile'?role('professional'):k==='teams'?role('coordinator','admin'):['automation','exceptions'].includes(k)?role('hr'):['admin','taxonomy'].includes(k)?role('hr','admin'):k==='cv'?role('professional','hr'):true;}
function shell(content){
 const navIcons=[0,1,2,3,4,2,5,6,7,7,3,7,3,7,5];
 return `<aside class="sidebar"><a class="brand" href="#home">${logo()}<span>PROINPA <b>TalentHub</b><small>Talento e investigación</small></span></a><div class="nav-label">ESPACIO INSTITUCIONAL</div><nav aria-label="Menú principal">${entries(menu).map(([k,n],i)=>allowed(k)?`<a href="#${k}" ${screen===k?'aria-current="page"':''}>${ico(navIcons[i])}${n}</a>`:'').join('')}</nav><div class="demo"><i></i><div><strong>Entorno de demostración</strong><small>Identidades y datos ficticios</small></div></div></aside><div class="layout"><header class="topbar">${btn('Menú','menu','mobile')}<form data-form="search"><input aria-label="Buscar en el directorio" type="search" name="q" placeholder="Buscar personas o competencias…" value="${E(filters.q)}"></form><div class="actions top-actions"><a href="#notifications" class="bell" aria-label="Notificaciones">${ico(6)}${d.notifications.some(n=>!n.read)?'<i></i>':''}</a><details class="account"><summary>${avatar({name:d.session.name})}<span>${E(d.session.label)}</span></summary><div class="account-menu"><strong>${E(d.session.name)}</strong><small>Cambiar cuenta ficticia</small>${accounts()}${btn('Cerrar sesión','logout')}</div></details></div></header><main class="content" id="content">${message?`<div class="notice" role="status">${E(message)}${btn('Cerrar','dismiss')}</div>`:''}${content}</main></div><dialog></dialog>`;
}
const sections=()=>Object.keys(d.labels).filter(k=>!['basics','orcid'].includes(k));
const editable=()=>sections().filter(k=>k!=='documents');
function pending(){return d.profiles.flatMap(p=>editable().flatMap(k=>p.records[k].filter(r=>r.status==='Pendiente de revisión').map(r=>({p,k,r}))));}
const employed=p=>!['Desvinculado','Archivado'].includes(p.employment);
function skillStats(){return d.catalog.map(s=>{const rows=d.profiles.filter(employed).flatMap(p=>p.records.skills.filter(r=>r.title===s));return [s,rows.length,rows.filter(r=>r.status==='Verificado').length];}).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'es'));}
function timeline(p){return ['education','experience','projects','publications','training'].flatMap(k=>p.records[k].map(r=>({name:r.title||project(r.projectId)?.name,label:d.labels[k],when:r.start||(r.year?r.year+'-01-01':r.date)}))).sort((a,b)=>String(b.when).localeCompare(String(a.when)));}
const history=rows=>rows.length?`<ul class="timeline">${rows.map(r=>`<li><strong>${E(r.name)}</strong><small>${E(r.label+' · '+date(r.when))}</small></li>`).join('')}</ul>`:empty('Todavía no hay actividad.');
const bars=rows=>`<div class="bars">${rows.map(([n,v])=>`<div><span>${E(n)}</span>${progress(100*v/Math.max(1,...rows.map(r=>r[1])),n)}<b>${v}</b></div>`).join('')}</div>`;
const stale=p=>(Date.now()-Math.max(Date.parse(p.updated)||0,Date.parse(p.confirmed)||0))/86400000>d.settings.reviewDays;
function home(){
 const p=me(), all=d.profiles.filter(p=>!['Desvinculado','Archivado'].includes(p.employment)), skills=skillStats(), complete=all.filter(q=>q.completion.percent===100).length;
 const pubs=all.flatMap(q=>q.records.publications);
 return heading('Espacio institucional',p?'Hola, '+p.name.split(' ')[0]:'Resumen institucional',p?'Consulta y actualiza tu trayectoria profesional.':'Consulta el talento y las capacidades registradas.',btn(p?'Ver mi perfil':'Explorar directorio','go|'+(p?'profile':'directory'),'primary'))+
 `<section class="hero"><div class="field-art" aria-hidden="true"></div><div class="hero-content"><div class="eyebrow">${p?'TU TRAYECTORIA':'MAPA VIVO DE CAPACIDADES'}</div><h2>${p?'Tu perfil profesional':'Conecta el conocimiento institucional'}</h2><p>${p?'Registra tu experiencia y mantén tus credenciales al día.':'Explora las relaciones entre especialistas, cultivos y proyectos.'}</p>${p?progress(p.completion.percent,'Completitud')+'<strong>'+p.completion.percent+'% completado</strong>':btn('Abrir mapa','go|map','light')}</div></section>
 <div class="metrics">${p?metric('Proyectos',p.records.projects.length,'Participaciones registradas',4)+metric('Publicaciones',p.records.publications.length,'Producción científica',5)+metric('Capacitaciones',p.records.training.length,'Formación continua',1)+metric('Credenciales pendientes',pending().filter(x=>x.p.id===p.id).length,'En revisión',7):metric('Profesionales',all.length,complete+' perfiles completos',2)+metric('Proyectos activos',d.projects.filter(p=>p.status==='Activo').length,'Investigación institucional',4)+metric('Publicaciones',pubs.length,'Registros científicos',5)+metric('Competencias',skills.filter(x=>x[1]).length,pending().length+' credenciales pendientes',3)}</div>
 <div class="grid two">${p?panel('Próximas acciones',`<p>Última modificación · ${date(p.updated)}</p><p>Vigencia confirmada · ${date(p.confirmed)}</p><div class="actions">${p.completion.missing.map(k=>btn(d.labels[k],['basics','orcid'].includes(k)?'editProfile':'profileTab|'+k)).join('')}${btn('Confirmar vigencia','confirm','primary')}</div>`)+panel('Actividad reciente',history(timeline(p).slice(0,4))):panel('Principales competencias',bars(skills.slice(0,6)))+panel('Publicaciones por año',bars(entries(pubs.reduce((a,r)=>(a[r.year||'Sin año']=(a[r.year||'Sin año']||0)+1,a),{}))))+panel('Formación académica',bars(d.degrees.map(n=>[n,all.filter(q=>q.records.education.some(r=>r.level===n)).length])))+panel('Actualización de perfiles',`<p>${complete} completos · ${all.length-complete} incompletos</p><p>${all.filter(stale).length} requieren revisión de vigencia</p><p>${skills.filter(x=>x[1]===1).length} posibles dependencias de una persona</p>`)}</div>`;
}
function profilePage(){
 const p=profile(pid)||me();
 if(!p)return heading('Directorio','Perfil no disponible');
 const mine=p.id===d.session.profileId;
 const privateView=mine||role('hr');
 const tabs=['summary',...sections().filter(k=>privateView||p.records[k].length),...(privateView?['history']:[])];
 if(!tabs.includes(tab))tab='summary';
 const title=k=>({summary:'Resumen',history:'Historial profesional'})[k]||d.labels[k];
 let body;
 if(tab==='summary')body=`<div class="grid two">${panel('Descripción profesional',`<p>${E(p.bio||'Sin descripción registrada.')}</p><h3>Competencias principales</h3>${tags(p.records.skills.map(r=>r.title))}<h3>Áreas y cultivos</h3>${tags([p.department,...p.crops])}<h3>Identificadores científicos</h3><p>${E(p.orcid||'ORCID sin registrar')}</p>`)}${panel('Actividad reciente',history(timeline(p).slice(0,5)))}</div>`;
 else if(tab==='history')body=panel(title(tab),history(timeline(p)))+(p.institutionalHistory?.length?panel('Cambios de cargo',p.institutionalHistory.map(x=>row(x.current.title,[date(x.date),x.previous.title+' → '+x.current.title,x.current.department].join(' · '))).join('')):'');
 else{
 const docs=tab==='documents', rows=p.records[tab];
 body=panel(title(tab),rows.length?`<div class="records">${rows.map(r=>{
 const review=d.reviews.filter(x=>x.recordId===r.id);
 return row(r.title||project(r.projectId)?.name,[r.level,r.organization,r.role,r.year,r.duration,r.modality,r.doi,r.source,r.identityState,r.projectStatus,r.validity?.status,r.validity?.expires,(r.start||r.date)&&date(r.start||r.date)].filter(Boolean).join(' · '),(r.status?status(r.status):'')+(r.origins?.length?`<details><summary>Procedencia</summary>${r.origins.map(o=>`<p>${E([o.label,date(o.collectedAt),o.evidence].filter(Boolean).join(' · '))}</p>`).join('')}</details>`:'')+(docs?doc(p,r.id):r.fileId?doc(p,r.fileId):'')+(mine&&!docs?btn('Editar','record|'+tab+'|'+r.id)+btn('Eliminar','delete|'+tab+'|'+r.id,'danger'):'')+(review.length?`<details><summary>Revisiones</summary>${review.map(x=>`<p>${E(date(x.date)+' · '+x.actor+' · '+x.previous+' → '+x.next+' · '+x.comment)}</p>`).join('')}</details>`:''));
 }).join('')}</div>`:empty(docs?'Adjunta evidencias al crear o editar una credencial.':'Todavía no hay registros.'),mine&&!docs?`<div class="actions">${tab==='skills'?btn('Solicitar competencia','requestSkill'):''}${btn('Añadir registro','record|'+tab,'primary')}</div>`:'');
 }
 return heading('Trayectoria profesional',mine?'Mi perfil':'Perfil profesional','',`<div class="actions">${mine?btn('Editar perfil','editProfile')+href('Exportar CV','/api/report?type=cv'):role('hr')?href('Ficha PDF','/api/report?type=brief&id='+p.id)+btn('Estado laboral','employment|'+p.id):role('coordinator')?btn('Solicitar ficha','requestAccess|'+p.id):''}</div>`)+
 `<section class="profile-cover"><div class="person">${avatar(p,true)}<div><h2>${E(p.name)}</h2><p>${E(p.title)}</p><small>${E(p.department+' · '+p.location)}</small></div></div><div>${tag(p.employment||'Activo','green')}${privateView?'<p>'+p.completion.percent+'% completado</p>'+progress(p.completion.percent,'Completitud'):''}</div></section><div class="metrics">${metric('Experiencia',p.years+' años','Periodos registrados',1)}${metric('Proyectos',p.records.projects.length,'Participaciones',4)}${metric('Publicaciones',p.records.publications.length,'Registros científicos',5)}${metric('Capacitaciones',p.records.training.length,'Formación continua',7)}</div><nav class="tabs" aria-label="Secciones del perfil">${tabs.map(k=>btn(title(k),'tab|'+k,k===tab?'selected':'')).join('')}</nav>${tab==='summary'?syncProfile(p,mine):''}${body}`;
}
function directory(){
 const r=results||{ids:[],total:0,page:1,pages:1}, f=filters, items=r.ids.map(profile);
 const fields=text('q','Búsqueda',f.q,'search')+select('crop','Cultivo',d.crops,f.crop,'Todos')+select('skill','Competencia',d.catalog,f.skill,'Todas')+select('department','Área',d.departments,f.department,'Todas')+
 `<details class="wide" ${['level','location','experience','project','publications','verified','language'].some(k=>f[k])?'open':''}><summary>Más filtros</summary><div class="form-grid nested">${select('level','Formación',d.degrees,f.level,'Todas')}${select('location','Ubicación',[...new Set(d.profiles.map(p=>p.location))],f.location,'Todas')}${text('experience','Experiencia mínima (años)',f.experience,'number')}${select('project','Proyecto',d.projects.map(p=>[p.id,p.name]),f.project,'Todos')}${text('language','Idioma',f.language)}${check('publications','1','Con publicaciones',f.publications)}${check('verified','1','Con credenciales verificadas',f.verified)}</div></details>`+
 select('order','Ordenar por',[['name','Nombre'],['experience','Experiencia']],f.order||'name','Nombre')+btn('Limpiar filtros','clear');
 return heading('Exploración de talento','Directorio de talento','Encuentra profesionales por competencias, trayectoria y cultivos.')+
 panel('Filtros',form('directory',fields,'Aplicar filtros'))+
 (r.matches?.length?panel('Motivos de coincidencia',r.matches.map(m=>row(profile(m.id)?.name,m.matches.map(x=>x.concept+' · '+x.type+' · '+x.state).join(' | '))).join('')):'')+
 `<div class="section-line"><strong>${r.total} resultados</strong><div class="actions">${btn('Tarjetas','layout|cards',layout==='cards'?'primary':'')}${btn('Tabla','layout|table',layout==='table'?'primary':'')}</div></div>`+
 (!items.length?empty('No encontramos perfiles con estos filtros.'):layout==='table'?`<div class="table-wrap"><table><thead><tr><th>Profesional</th><th>Área</th><th>Formación</th><th>Experiencia</th><th>Perfil</th></tr></thead><tbody>${items.map(p=>`<tr><td>${E(p.name)}</td><td>${E(p.department)}</td><td>${E(p.records.education[0]?.level||'Sin registro')}</td><td>${p.years} años</td><td>${btn('Consultar','open|'+p.id)}</td></tr>`).join('')}</tbody></table></div>`:
 `<div class="grid cards">${items.map(p=>`<article class="panel card"><div class="person">${avatar(p)}<div><h3>${E(p.name)}</h3><small>${E(p.title)}</small></div></div><p>${E(p.department+' · '+p.location)}</p>${tags(p.records.skills.slice(0,3).map(r=>r.title))}<p>${E(p.records.education[0]?.level||'Formación sin registrar')} · ${p.years} años · ${p.records.projects.length} proyectos</p>${p.records.skills.some(r=>r.status==='Verificado')?status('Verificado'):status('Declarado')}<div class="card-foot">${btn('Consultar perfil','open|'+p.id)}</div></article>`).join('')}</div>`)+
 `<div class="pagination">${r.page>1?btn('Anterior','page|'+(r.page-1)):''}<span>Página ${r.page} de ${r.pages}</span>${r.page<r.pages?btn('Siguiente','page|'+(r.page+1)):''}</div>`;
}
function mapPage(){
 const s=skillStats();
 skill ||= s[0]?.[0];
 const people=d.profiles.filter(employed).filter(p=>p.records.skills.some(r=>r.title===skill));
 const unique=list=>[...new Set(list)];
 const groups=[
 ['Profesionales',people.map(p=>p.name),2],['Proyectos',unique(people.flatMap(p=>p.records.projects.map(r=>project(r.projectId)?.name))).filter(Boolean),4],
 ['Áreas de investigación',unique(people.map(p=>p.department)),3],['Cultivos',unique(people.flatMap(p=>p.crops)),8],
 ['Publicaciones',people.flatMap(p=>p.records.publications.map(r=>r.title)),5],
 ['Competencias vinculadas',unique(people.flatMap(p=>p.records.skills.map(r=>r.title))).filter(v=>v!==skill),7]];
 const graph=panel('Explorar competencia',form('map',select('skill','Competencia',d.catalog,skill,'Seleccionar',true),'Explorar'))+
 `<div class="network"><div class="network-core">${ico(3)}<strong>${E(skill)}</strong><small>${people.length} profesionales registrados</small></div><div class="network-groups">${groups.map(([title,items,n])=>`<details class="node"><summary>${ico(n)}<strong>${E(title)}</strong>${tag(items.length)}</summary><ul>${items.slice(0,12).map(x=>`<li>${title==='Competencias vinculadas'?btn(x,'skill|'+x):E(x)}</li>`).join('')||'<li>Sin registros</li>'}${items.length>12?'<li>Se muestran los primeros 12 resultados.</li>':''}</ul></details>`).join('')}</div></div>`+
 panel('Especialistas y evidencias',people.map(p=>{const r=p.records.skills.find(r=>r.title===skill);return row(p.name,p.department,status(r.status)+(r.fileId?doc(p,r.fileId):'')+btn('Consultar perfil','open|'+p.id));}).join('')||empty('Sin especialistas registrados.'));
 const analytics=`<div class="metrics">${metric('Con especialistas',s.filter(r=>r[1]).length,'Competencias con registros',3)}${metric('Posible dependencia',s.filter(r=>r[1]===1).length,'Requiere evaluación humana',1)}${metric('Con respaldo verificado',s.filter(r=>r[2]).length,'Competencias',7)}</div>`+
 panel('Cobertura por competencia',`<div class="table-wrap"><table><thead><tr><th>Competencia</th><th>Registrada</th><th>Verificada</th><th>Cobertura</th></tr></thead><tbody>${s.map(([n,total,verified])=>`<tr><td>${btn(n,'skill|'+n)}</td><td>${total}</td><td>${verified}</td><td>${total===1?tag('Posible dependencia','amber'):total===0?'Sin registros':'Varios especialistas'}</td></tr>`).join('')}</tbody></table></div>`);
 return heading('Inteligencia institucional','Mapa Vivo de Capacidades','Explora las conexiones entre capacidades y trayectoria registrada.')+`<div class="section-line actions">${btn('Vista gráfica','mapMode|graph',mapMode==='graph'?'primary':'')}${btn('Vista analítica','mapMode|analytics',mapMode==='analytics'?'primary':'')}</div>`+(mapMode==='graph'?graph:analytics);
}
const projectOptions=()=>d.projects.map(p=>[p.id,p.name]);
const profileOptions=()=>d.profiles.map(p=>[p.id,p.name]);
function projects(){
 const list=d.projects.filter(p=>(!pf.q||p.name.toLowerCase().includes(pf.q.toLowerCase()))&&(!pf.crop||p.crop===pf.crop)&&(!pf.department||p.department===pf.department)&&(!pf.status||p.status===pf.status));
 return heading('Investigación institucional','Proyectos','Consulta los proyectos y las participaciones profesionales.',role('admin','coordinator')?btn('Nuevo proyecto','project','primary'):'')+
 panel('Filtrar proyectos',form('projects',text('q','Nombre',pf.q,'search')+select('crop','Cultivo',d.crops,pf.crop,'Todos')+select('department','Área',d.departments,pf.department,'Todas')+select('status','Estado',['Activo','Finalizado'],pf.status,'Todos'),'Aplicar filtros'))+
 `<div class="grid cards">${list.map(p=>`<article class="panel card">${tags([p.status,p.crop])}<h3>${E(p.name)}</h3><p>${E(p.description)}</p><small>${E(p.department+' · '+p.location)}</small><div class="card-foot">${btn('Ver proyecto','projectDetail|'+p.id)}</div></article>`).join('')||empty('No hay proyectos con esos filtros.')}</div>`;
}
function teams(){
 const t=d.teams.find(x=>x.id===team)||d.teams[0];
 return heading('Planificación de investigación','Conformación de equipos','Selecciona especialistas y comprueba la cobertura de tu propuesta.',btn('Nueva propuesta','team','primary'))+
 (!t?panel('Propuestas',empty('Crea una propuesta o carga el ejemplo de producción sostenible de papa.'),btn('Cargar caso de papa','teamExample')):panel('Propuestas',form('teamSelect',select('id','Propuesta',d.teams.map(x=>[x.id,x.name]),t.id,'Seleccionar',true),'Abrir propuesta'))+
 panel(t.name,`<p>${E(t.description)}</p>${tags([t.crop,t.degree,t.minimumYears?t.minimumYears+' años de experiencia':'',t.certification].filter(Boolean))}`,`<div class="actions">${btn('Editar propuesta','team|'+t.id)}${href('Reporte PDF','/api/report?type=team&id='+t.id)}</div>`)+
 `<div class="metrics">${metric('Cobertura registrada',t.coverage.percent+'%',t.requirements.length+' competencias requeridas',3)}${metric('Cobertura verificada',t.coverage.supported+'%','Con credenciales verificadas',7)}${metric('Integrantes',t.members.length,'Disponibilidad por confirmar',2)}</div>`+
 panel('Cobertura por competencia',(t.credentialPending?.length?'<p>Certificación vigente sin acreditar · '+E(t.credentialPending.join(', '))+'</p>':'')+t.coverage.rows.map(r=>row(r.value,r.people.join(', ')||'Sin cobertura registrada',r.supported?tag('Verificada','green'):r.people.length?tag('Registrada'):tag('Por cubrir','amber'))).join(''))+
 panel('Selección de integrantes',`<p>Las coincidencias se calculan a partir de competencias, respaldo, experiencia y proyectos. Los requisitos sin evidencia quedan por confirmar.</p>`+form('command',hidden('op','members')+hidden('id',t.id)+`<div class="wide">${[...t.candidates,...t.members.filter(id=>!t.candidates.some(c=>c.id===id)).map(id=>({id,name:profile(id)?.name,skills:[],verified:0,experience:profile(id)?.years,related:0,pending:[],score:0}))].map(c=>`<article class="row"><div>${check('members',c.id,c.name,t.members.includes(c.id))}<p>${E((c.skills.join(', ')||'Sin coincidencias registradas')+' · '+c.verified+' verificadas · '+c.experience+' años · '+c.related+' proyectos relacionados')}</p>${c.pending.length?`<small>${E('Por confirmar: '+c.pending.join(', '))}</small>`:''}</div>${tag(c.score+' puntos','green')}</article>`).join('')||empty('Sin candidatos con coincidencias registradas.')}</div>`,'Guardar integrantes')));
}
function reports(){
 return heading('Exportación','Reportes','Descarga documentos con los datos de trayectoria autorizados.')+`<div class="grid two">${me()?panel('Trayectoria profesional',`<div class="actions">${href('CV completo','/api/report?type=cv')}${href('Ficha profesional','/api/report?type=brief')}${btn('CV para convocatoria','focus')}</div>`):panel('Fichas profesionales',btn('Seleccionar profesional','go|directory','primary'))}
 ${role('admin','hr')?panel('Indicadores institucionales',`<div class="actions">${href('Reporte institucional','/api/report?type=institution')}${href('Directorio CSV','/api/csv')}</div>`):''}
 ${role('admin','coordinator')?panel('Propuestas de equipo',d.teams.length?`<div class="stack">${d.teams.map(t=>href(t.name,'/api/report?type=team&id='+t.id)).join('')}</div>`:btn('Crear propuesta','go|teams','primary')):''}</div>`;
}
function notifications(){
 return heading('Cuenta','Notificaciones','Consulta novedades sobre credenciales y solicitudes.',d.notifications.some(n=>!n.read)?btn('Marcar como leídas','read'):'')+panel('Bandeja de entrada',d.notifications.map(n=>row(n.message,date(n.date),tag(n.read?'Leída':'Nueva',n.read?'':'green'))).join('')||empty('No tienes notificaciones.'));
}
function administration(){
 return heading('Gestión institucional','Administración','Gestiona el catálogo, la revisión y las actualizaciones.')+
 (role('hr')?panel('Credenciales pendientes',pending().map(({p,k,r})=>row(r.title||project(r.projectId)?.name,p.name+' · '+d.labels[k],(r.fileId?doc(p,r.fileId):tag('Sin archivo adjunto','amber'))+btn('Revisar','review|'+p.id+'|'+k+'|'+r.id,'primary'))).join('')||empty('No hay credenciales pendientes.')):'')+
 panel('Catálogo de competencias',tags(d.catalog)+d.requests.map(r=>row(r.name,date(r.date),btn('Incorporar','resolve|'+r.id+'|yes')+btn('Descartar','resolve|'+r.id+'|no','danger'))).join(''),btn('Añadir competencia','catalog','primary'))+
 panel('Actualización de perfiles',[...d.profiles].sort((a,b)=>Number(stale(b))-Number(stale(a))||a.completion.percent-b.completion.percent).map(p=>row(p.name,p.completion.percent+'% completo · Última modificación '+date(p.updated),btn('Solicitar actualización','remind|'+p.id))).join(''))+
 (role('admin')?panel('Auditoría',d.audit.map(a=>row(a.action+' · '+a.subject,roles[a.role]+' · '+date(a.date)+' · '+a.detail)).join('')||empty('Todavía no hay acciones registradas.')):'');
}
function settings(){
 return heading('Cuenta','Configuración','Consulta tu rol y las preferencias de demostración.')+
 panel('Cuenta de demostración',`<p>Rol activo · <strong>${E(d.session.label)}</strong></p><p>Intervalo de revisión · ${d.settings.reviewDays} días</p>`,role('admin')?btn('Cambiar intervalo','settings'):'')+
 (me()?panel('Vigencia del perfil',`<p>Última confirmación · ${date(me().confirmed)}</p>`,btn('Confirmar vigencia','confirm','primary')):'');
}

let auto, rosterPreview, autoResult;
let taxonomyData,governanceData,historyTax=false,nodeTax='',taxSearch='',cvDraft;
const pages={home,profile:profilePage,directory,map:mapIntegrated,projects,teams,reports,notifications,admin:administration,settings,automation,exceptions,taxonomy:taxonomyPage,governance:governancePage,cv:cvPage};
async function render(){
 const version=++generation;
 if(!d)return login();
 const [key,id]=(location.hash.slice(1)||'home').split('/');
 screen=Object.hasOwn(pages,key)&&allowed(key)?key:'home';
 if(screen==='profile')pid=me()?.id;
 if(screen==='directory'&&id){screen='profile';pid=id;}
 if(['automation','exceptions'].includes(screen)){
  try{auto=await api('automation');}
  catch(e){message=e.message;}
  if(version!==generation)return;
 }
 if(['map','taxonomy','governance','cv'].includes(screen)){
  try{if(['map','taxonomy'].includes(screen))taxonomyData=await api('taxonomy'+(historyTax?'?history=1':''));else governanceData=await api('governance');}
  catch(e){message=e.message;}
  if(version!==generation)return;
 }
 if(screen==='directory'){
  $('#app').innerHTML=shell('<p role="status">Cargando resultados…</p>');
  try{results=await api('directory?'+query(filters));}
  catch(e){message=e.message;results=null;}
  if(version!==generation)return;
 }
 $('#app').innerHTML=shell(pages[screen]());
}
function go(key){if(location.hash.slice(1)===key||!location.hash&&key==='home')return render();location.hash=key;}
function dialog(title,body){
 const box=$('dialog');
 box.innerHTML=`<div class="dialog-head"><h2>${E(title)}</h2>${btn('Cerrar','close')}</div>${body}`;
 if(!box.open)box.showModal();
}
const cmd=(title,op,body,extra={})=>dialog(title,form('command',hidden('op',op)+entries(extra).map(([k,v])=>hidden(k,v)).join('')+body,op==='delete'?'Eliminar registro':'Guardar'));
const fields={
 education:[['organization','Universidad o institución'],['country','País'],['start','Inicio','date'],['end','Finalización','date'],['studyStatus','Estado de estudios'],['specialty','Especialidad']],
 experience:[['organization','Institución'],['start','Inicio','date'],['end','Finalización','date'],['responsibilities','Responsabilidades','area'],['achievements','Logros','area'],['relatedSkills','Competencias relacionadas (separadas por comas)']],
 skills:[['skillYears','Años de experiencia','number'],['relatedCrops','Cultivos relacionados'],['lastUsed','Última aplicación','date']],
 projects:[['role','Rol profesional'],['start','Inicio','date'],['end','Finalización','date'],['activities','Actividades','area'],['contributions','Aportes','area'],['relatedSkills','Competencias utilizadas (separadas por comas)']],
 publications:[['kind','Tipo de publicación'],['authors','Autores'],['journal','Revista o editorial'],['year','Año','number'],['doi','DOI'],['link','Enlace','url'],['externalId','Identificador externo'],['relatedSkills','Competencias relacionadas (separadas por comas)']],
 training:[['organization','Institución organizadora'],['date','Fecha','date'],['duration','Duración'],['modality','Modalidad'],['relatedSkills','Competencias adquiridas (separadas por comas)']],languages:[]
};
function editRecord(k,id){
 const r=me().records[k].find(x=>x.id===id)||{};
 let body=k==='projects'?select('projectId','Proyecto',projectOptions(),r.projectId,'Seleccionar',true):k==='skills'?text('title','Competencia',r.title,'text',true).replace(' name="title"',' list="competency-list" name="title"')+'<datalist id="competency-list">'+[...new Set(d.skillOptions||d.catalog)].map(x=>'<option value="'+E(x)+'">').join('')+'</datalist>':text('title',({education:'Nombre del título',experience:'Cargo',training:'Nombre de la capacitación',languages:'Idioma'})[k]||'Título',r.title,'text',true);
 if(k==='education')body+=select('level','Nivel académico',d.degrees,r.level);
 if(['skills','languages'].includes(k))body+=select('level','Nivel',['Inicial','Intermedio','Avanzado','Experto'],r.level);
 body+=fields[k].map(([key,label,type])=>type==='area'?area(key,label,r[key]):text(key,label,r[key],type)).join('');
 if(k==='publications'&&d.crossrefEnabled)body+=`<div class="wide actions">${btn('Consultar DOI en Crossref','crossref')}<output class="lookup-result" aria-live="polite"></output></div>${hidden('crossref','0')}`;
 if(['training','languages'].includes(k))body+=select('credentialType','Regla de vigencia',d.validityRules.map(x=>[x.id,x.title]),r.credentialType,'Sin regla')+text('issued','Fecha de emisión',r.issued,'date')+text('examDate','Fecha de evaluación',r.examDate,'date')+text('expires','Fecha explícita de vencimiento',r.expires,'date')+check('permanent','1','Sin vencimiento',r.permanent)+check('renewing','1','En renovación',r.renewing);
 if(k==='experience')body+=check('current','1','Cargo actual',r.current);
 if(k!=='languages')body+='<label class="wide">Evidencia (PDF, PNG o JPEG)<input type="file" name="file" accept="application/pdf,image/png,image/jpeg"></label>';
 cmd(id?'Editar registro':'Añadir '+d.labels[k].toLowerCase(),'record',body,{kind:k,id:id||''});
}
function editProfile(){
 const p=me();
 cmd('Editar perfil','profile',text('location','Ubicación',p.location,'text',true)+text('orcid','ORCID',p.orcid)+area('bio','Descripción profesional',p.bio)+checks('crops','Cultivos',d.crops,p.crops)+checks('na','Categorías no aplicables',entries(d.labels).filter(([x])=>x!=='basics'),p.na));
}
function editProject(id){
 const p=project(id)||{};
 cmd(id?'Editar proyecto':'Nuevo proyecto','project',text('name','Nombre',p.name,'text',true)+select('department','Área',d.departments,p.department,'Seleccionar',true)+select('crop','Cultivo',d.crops,p.crop,'Seleccionar',true)+select('status','Estado',['Activo','Finalizado'],p.status||'Activo','Seleccionar',true)+text('start','Inicio del proyecto',p.start,'date')+text('end','Fin del proyecto',p.end,'date')+text('funding','Institución financiadora',p.funding)+text('location','Ubicación',p.location)+area('description','Descripción',p.description),{id:id||''});
}
function projectDetail(id){
 const p=project(id);
 const members=d.profiles.flatMap(x=>x.records.projects.filter(r=>r.projectId===id).map(r=>[x,r]));
 dialog(p.name,`<p>${E(p.description)}</p><p>${E([p.department,p.crop,p.status,p.funding,p.location].filter(Boolean).join(' · '))}</p><h3>Participaciones profesionales</h3>${members.map(([x,r])=>row(x.name,[r.role,r.relatedSkills].filter(Boolean).join(' · '))).join('')||empty('Todavía no hay participaciones.')}${role('coordinator','admin')?`<div class="actions">${btn('Editar proyecto','project|'+id)}${btn('Vincular profesional','projectMember|'+id,'primary')}</div>`:''}`);
}
const example={name:'Producción sostenible de papa',description:'Propuesta ficticia para evaluar capacidades en sistemas de producción de papa.',crop:'Papa',requirements:['Fitopatología','Control biológico','Manejo de suelos','Biotecnología vegetal','Economía agrícola','Criopreservación avanzada']};
function editTeam(id,useExample){
 const t=d.teams.find(x=>x.id===id)||(useExample?example:{});
 cmd(id?'Editar propuesta':'Nueva propuesta','team',text('name','Nombre de la propuesta',t.name,'text',true)+select('crop','Cultivo relacionado',d.crops,t.crop,'Seleccionar',true)+area('description','Descripción',t.description)+text('minimumYears','Experiencia mínima (años)',t.minimumYears||0,'number')+select('degree','Nivel académico requerido',d.degrees,t.degree,'Sin requisito')+text('certification','Certificación vigente obligatoria (opcional)',t.certification)+checks('requirements','Competencias requeridas',d.catalog,t.requirements)+checks('mandatory','Competencias obligatorias para candidatos',d.catalog,t.mandatory),{id:id||''});
}
async function save(body){
 const r=await api('command',body);
 if(r.source)autoResult=r;
 if(body.op==='team')team=r.id;
 await refresh();
 message='Cambios guardados.';
 await render();
}
async function act(raw){
 const [key,a,b,c]=raw.split('|');
 switch(key){
 case 'login':{
  const status=$('.login .status');
  const buttons=[...document.querySelectorAll('[data-act^="login|"]')];
  buttons.forEach(x=>x.disabled=true);
  if(status)status.textContent='Abriendo cuenta…';
  try{await api('login',{role:a});await refresh();filters={};tab='summary';message='';await go('home');}
  catch(e){if(status)status.textContent=e.message;else throw e;}
  finally{buttons.forEach(x=>x.disabled=false);}
  return;
 }
 case 'logout':await api('logout',{});d=null;generation++;return login();
 case 'close':return $('dialog').close();
 case 'menu':return $('.sidebar').classList.toggle('open');
 case 'dismiss':message='';return $('.notice')?.remove();
 case 'go':if(a==='profile')tab='summary';return go(a);
 case 'open':tab='summary';return go('directory/'+a);
 case 'tab':tab=a;return render();
 case 'profileTab':tab=a;return go('profile');
 case 'editProfile':return editProfile();
 case 'record':return editRecord(a,b);
 case 'delete':return cmd('Eliminar registro','delete','<p class="wide">Se eliminará también la evidencia vinculada.</p>',{kind:a,id:b});
 case 'clear':filters={};return render();
 case 'page':filters.page=a;return render();
 case 'layout':layout=a;return render();
 case 'skill':skill=a;mapMode='graph';return render();
 case 'mapMode':mapMode=a;return render();
 case 'project':return editProject(a);
 case 'projectDetail':return projectDetail(a);
 case 'projectMember':return cmd('Vincular profesional','projectMember',select('profileId','Profesional',profileOptions(),'','Seleccionar',true)+text('role','Rol en el proyecto','','text',true),{projectId:a});
 case 'team':case 'teamExample':return editTeam(a,key==='teamExample');
 case 'confirm':case 'read':return save({op:key});
 case 'remind':return save({op:key,id:a});
 case 'catalog':case 'requestSkill':return cmd(key==='catalog'?'Añadir competencia':'Solicitar competencia',key,text('name','Nombre','','text',true));
 case 'resolve':return save({op:'resolveSkill',id:a,approve:b==='yes'});
 case 'institutionalRole':case 'roster':case 'linkedInImport':case 'documentImport':case 'trainingImport':case 'syncEnqueue':case 'syncSettings':case 'autoReview':case 'runDetail':case 'disconnect':return runDialog(key,a);
 case 'cancelSync':return save({op:key,id:a});
 case 'employment':case 'requestAccess':case 'decideAccess':case 'taxonomyEdit':case 'expirySettings':case 'expiryRule':case 'docLimits':case 'agrovocRefresh':case 'openCv':case 'copyCv':case 'cvFormat':case 'cvPreviewToggle':case 'taxNode':case 'taxHistory':case 'secureDoc':return integralAction(key,a,b);
 case 'settings':return cmd('Intervalo de revisión','settings',text('days','Días entre revisiones',d.settings.reviewDays,'number',true));
 case 'review':return cmd('Revisar credencial','review',select('status','Decisión',['Verificado','Observado'],'','Seleccionar',true)+area('comment','Observación (obligatoria si se solicitan correcciones)'),{profileId:a,kind:b,id:c});
 case 'crossref':{
  const form=$('dialog form'), output=form.querySelector('output');
  const button=form.querySelector('[data-act=crossref]');
  button.disabled=true; output.textContent='Consultando Crossref…';
  try {
   const metadata=await api('crossref?'+query({doi:form.elements.doi.value}));
   for(const name of ['title','journal','authors','year','kind','link','doi']) if(metadata[name])form.elements[name].value=metadata[name];
   form.elements.crossref.value='1';
   output.textContent='Revisa los campos antes de guardar.'+(metadata.published?' Fecha: '+metadata.published:'');
  }catch(error){output.textContent=error.message;}
  finally{button.disabled=false;}
  return;
 }
 case 'focus':return dialog('CV para convocatoria',`<form action="/api/report" method="get" class="form-grid">${hidden('type','focus')}${checks('skill','Competencias para destacar',me().records.skills.map(r=>r.title))}<button class="button primary">Descargar PDF</button></form>`);
 }
}
$('#app').addEventListener('click',async e=>{
 const target=e.target.closest('[data-act]');
 if(!target)return;
 try{await act(target.dataset.act);}
 catch(error){message=error.message;await render();}
});
$('#app').addEventListener('submit',async e=>{
 const node=e.target, key=node.dataset.form;
 if(!key)return;
 e.preventDefault();
 const fd=new FormData(node), values=Object.fromEntries(fd);
 switch(key){
 case 'search':filters={q:values.q};return go('directory');
 case 'directory':filters=values;return render();
 case 'projects':pf=values;return render();
 case 'map':skill=values.skill;return render();
 case 'teamSelect':team=values.id;return render();
 case 'rosterPreview':case 'rosterMapping':case 'rosterCommit':return handleRoster(key,node,fd);
 case 'taxSearch':taxSearch=values.query||'';return render();
 case 'cvAnalyse':case 'agrovocRefresh':return integralSubmit(key,node,fd);
 }
 const status=node.querySelector('.status'), submit=node.querySelector('button:not([type])');
 if(submit)submit.disabled=true;
 if(status)status.textContent='Guardando…';
 try{
  for(const [op,list] of [['profile',['na','crops']],['team',['requirements','mandatory']],['members',['members']]])if(op===values.op)for(const name of list)values[name]=fd.getAll(name);
  if(['linkedInImport','documentImport'].includes(values.op))values.files=await Promise.all(fd.getAll('files').map(readUpload));
  if(values.op==='trainingImport')values.file=await readUpload(fd.get('file'));
  if(values.op==='linkedInImport')values.authorized=fd.has('authorized');
  if(values.op==='syncSettings')values.paused=fd.has('paused');
  if(values.op==='taxonomyEdit')values.active=!fd.has('inactive');
  if(values.op==='saveCv'){
    const answer=await api('command',values);message='Versión guardada.';cvDraft=null;await render();return answer;
  }
  if(values.op==='record'){
   const file=fd.get('file');
   delete values.file;
   values.current=fd.has('current');values.permanent=fd.has('permanent');values.renewing=fd.has('renewing');
   if(file?.size){
    const ext=file.name.split('.').at(-1).toLowerCase().replace('jpeg','jpg');
    if(file.size>(d.documentLimits[ext]||5)*1024*1024)throw Error('El archivo supera el límite configurado.');
    const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('No se pudo leer la evidencia.'));reader.readAsDataURL(file);});
    values.file={name:file.name,mime:file.type,data:encoded};
   }
  }
  await save(values);
 }catch(error){if(status)status.textContent=error.message;else{message=error.message;await render();}}
 finally{if(submit)submit.disabled=false;}
});
window.addEventListener('hashchange',render);
try{
 const {session}=await api('session');
 if(session){await refresh();await render();}else login();
}catch(error){$('#app').textContent=error.message;}

function readUpload(file){
 const ext=file?.name.split('.').at(-1).toLowerCase().replace('jpeg','jpg');
 if(!file?.size||file.size>(d.documentLimits[ext]||5)*1024*1024)throw Error('Selecciona un archivo dentro del límite configurado.');
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve({name:file.name,data:String(reader.result).split(',')[1]});
  reader.onerror=()=>reject(Error('No se pudo leer el archivo.'));
  reader.readAsDataURL(file);
 });
}
const uploadField=(key,label,accept,multiple=false)=>`<label class="wide">${E(label)}<input name="${key}" type="file" accept="${accept}" ${multiple?'multiple':''} required></label>`;
function syncProfile(p,mine){
 const found=sections().filter(k=>k!=='documents').flatMap(k=>p.records[k]).filter(r=>r.origins?.length);
 return panel('Sincronización y procedencia',`<p>${p.lastSync?'Última sincronización · '+date(p.lastSync):'Sin sincronizaciones registradas'} · ${found.length} registros con fuentes</p>${tags([...new Set(found.flatMap(r=>r.origins.map(o=>o.label)))])}${p.identityConfirmed?tag('Identidad científica confirmada','green'):''}`,
 mine?`<div class="actions">${btn('Importar exportación de LinkedIn','linkedInImport')}${p.identityConfirmed?btn('Desvincular identidad','disconnect'):''}</div>`:'');
}
function automation(){
 if(!auto)return heading('Inteligencia institucional','Automatización','No se pudo cargar el centro.');
 const m=auto.metrics;
 const active=auto.jobs.filter(x=>['En cola','Procesando'].includes(x.status));
 return heading('Inteligencia institucional','Automatización','Descubre, organiza y actualiza trayectorias con las fuentes autorizadas.',btn('Importar trabajadores','roster','primary'))+
 `<section class="hero auto-hero"><div class="field-art" aria-hidden="true"></div><div class="hero-content"><div class="eyebrow">AUTODISCOVERY · AUTOSYNC</div><h2>Trayectorias que se mantienen al día</h2><p>Revisa las excepciones y sigue el avance de cada fuente.</p><div class="actions">${btn('Importar documentos','documentImport','light')}${btn('Bandeja de revisión','go|exceptions','light')}${btn('Configurar AutoSync','syncSettings','light')}</div></div></section>`+
 `<div class="metrics auto-metrics">${metric('Perfiles creados',m.created,'Por planilla institucional',2)}${metric('Registros descubiertos',m.found,'Filas y resultados procesados',3)}${metric('Registros incorporados',m.added,'Incluye perfiles e identidades',7)}${metric('Publicaciones incorporadas',m.publications,'Trayectorias enriquecidas',5)}${metric('Documentos procesados',m.documents,'Archivos únicos guardados',4)}${metric('Duplicados evitados',m.duplicates,'Archivos, filas y registros',7)}${metric('Excepciones abiertas',m.pending,'Bandeja de revisión',6)}${metric('Errores de procesamiento',m.errors,'Últimas ejecuciones',6)}</div>`+
 (autoResult?panel('Última operación',`<p>${autoResult.found} procesados · ${autoResult.added} incorporados · ${autoResult.duplicates} duplicados · ${autoResult.pending} enviados a revisión.</p>${autoResult.errors.map(e=>`<p class="status">${E(e)}</p>`).join('')}`):'')+
 panel('Actividad de AutoSync',`<p>${auto.settings.paused?'En pausa':'Activo'} · Intervalo de ${auto.settings.interval} días · ${active.length} tareas visibles en curso</p>${active.map(j=>row(profile(j.profileId)?.name||'Perfil',j.type+' · '+j.status+' · '+date(j.due),j.status==='En cola'?btn('Cancelar','cancelSync|'+j.id):'')).join('')||empty('La cola está al día.')}`,btn('Actualizar ahora','go|automation'))+
 panel('Indicadores de automatización',`<div class="tags">${tag('Intervención cero · '+(m.zero===null?'Sin datos':m.zero+'%'),'green')}${tag('Enviados a revisión · '+(m.review===null?'Sin datos':m.review+'%'))}${tag('Duplicados detectados · '+(m.duplicateRate===null?'Sin datos':m.duplicateRate+'%'))}${tag('Ahorro de tiempo · sin medición de referencia')}${tag('Precisión de atribución · pendiente de muestra revisada')}</div>`)+
 `<div class="section-line"><h2>Fuentes de información</h2></div><div class="grid cards auto-sources">${auto.lessons.map(([key,name,state,authorization,info,level])=>{
   const runs=auto.runs.filter(r=>r.source===key), recent=runs[0], next=auto.jobs.filter(j=>j.type===key&&j.status==='En cola').map(j=>j.due).sort()[0];
   const enabled=auto.science[key]||key==='folders'&&auto.folderEnabled;
   const actions=({roster:btn('Importar planilla','roster')+' '+btn('Cambio de cargo','institutionalRole'),documents:btn('Cargar lote','documentImport'),linkedin:btn('Importar exportación','linkedInImport'),
     training:btn('Importar asistencia','trainingImport'),mail:btn('Recepción de prueba','documentImport|mail'),whatsapp:btn('Recepción de prueba','documentImport|whatsapp'),
     scientific:btn('Programar búsqueda','syncEnqueue|scientific'),projects:btn('Consultar proyectos','go|projects')})[key]||(enabled?btn('Programar sincronización','syncEnqueue|'+key):'');
   return `<article class="panel card"><div class="actions">${tag(enabled?(key==='folders'?'Disponible · Carpeta local':'Disponible · API habilitada'):state,enabled?'green':'')}${tag('Nivel '+level)}</div><h3>${E(name)}</h3><p>${E(info)}</p><small>${E(authorization)} · ${recent?date(recent.date):'Sin ejecuciones'} · ${runs.reduce((n,r)=>n+r.found,0)} recuperados</small><small>Próxima · ${next?date(next):'Sin tarea programada'} · Errores · ${runs.reduce((n,r)=>n+r.errors.length,0)}</small><div class="card-foot">${actions}</div></article>`;
 }).join('')}</div><div class="section-line"><h2>Historial de sincronización</h2></div>`+
 panel('Ejecuciones recientes',auto.runs.map(r=>row(auto.lessons.find(x=>x[0]===r.source)?.[1]||r.source,date(r.date)+' · '+r.ms+' ms · '+r.added+' incorporados · '+r.pending+' excepciones · '+r.errors.length+' errores',btn('Ver ejecución','runDetail|'+r.id))).join('')||empty('Todavía no hay ejecuciones.'));
}
function exceptions(){
 if(!auto)return heading('Control de atribución','Bandeja de revisión');
 const open=auto.reviews.filter(x=>['Pendiente','Pospuesta','Confirmación solicitada'].includes(x.status));
 return heading('Control de atribución','Bandeja de revisión','Resuelve propietarios ambiguos, conflictos y equivalencias.',btn('Volver a Automatización','go|automation'))+
 panel('Excepciones abiertas',open.map(x=>row(x.record.title||x.record.orcid||x.source.evidence,[x.source.label,x.reason,x.claim?.name||'Propietario por identificar',x.status].join(' · '),btn('Resolver','autoReview|'+x.id,'primary'))).join('')||empty('No tienes excepciones abiertas.'))+
 panel('Decisiones registradas',auto.reviews.filter(x=>!open.includes(x)).slice(0,30).map(x=>row(x.record.title||x.record.orcid||x.source.evidence,x.status+' · '+date(x.resolvedAt),tag(profile(x.selectedProfileId)?.name||x.source.label))).join('')||empty('Sin decisiones registradas.'));
}
function runDialog(key,id){
 const choices=d.profiles.map(p=>[p.id,[p.name,p.staffId,p.department].filter(Boolean).join(' · ')]);
 const profileChoice=()=>select('profileId','Profesional',choices,'','Seleccionar',true);
 if(key==='institutionalRole')return cmd('Cambio institucional de cargo',key,profileChoice()+text('title','Nuevo cargo','','text',true)+select('department','Nueva área',d.departments,'','Seleccionar',true));
 if(key==='roster'){
  rosterPreview=null;
  return dialog('Importar trabajadores',`<p>Usa una planilla ficticia XLSX, CSV o JSON. La creación de perfiles es independiente del acceso a la plataforma.</p>${form('rosterPreview',uploadField('file','Planilla institucional','.xlsx,.csv,.json'),'Preparar vista previa')}`);
 }
 if(key==='linkedInImport')return cmd('Importar exportación de LinkedIn',key,(!me()?profileChoice():'')+uploadField('files','ZIP, CSV profesionales o PDF con texto (hasta tres)','.zip,.csv,.pdf',true)+`<div class="wide">${check('authorized','1','La exportación está autorizada por su titular')}</div>`);
 if(key==='documentImport')return cmd(id?'Recepción local de prueba':'Procesar documentos',key,`<p class="wide">Carga hasta tres archivos ficticios por lote. Los documentos sin texto compatible se remiten a revisión.</p>`+uploadField('files','Documentos institucionales','.pdf,.docx,.xlsx,.csv,.txt,.jpg,.jpeg,.png',true),{source:id||'documents'});
 if(key==='trainingImport')return cmd('Importar asistentes',key,text('title','Capacitación','','text',true)+text('organization','Organización')+text('date','Fecha','','date',true)+uploadField('file','Planilla con nombre, código o correo','.xlsx,.csv,.json'));
 if(key==='syncEnqueue')return cmd('Programar sincronización',key,id==='folders'?'<p class="wide">Se revisará la carpeta local autorizada configurada en el servidor.</p>':profileChoice(),{source:id});
 if(key==='syncSettings')return cmd('Configurar AutoSync',key,text('days','Intervalo en días',auto.settings.interval,'number',true)+check('paused','1','Pausar cola',auto.settings.paused));
 if(key==='disconnect')return cmd('Desvincular identidad científica',key,'<p class="wide">Se detendrán las sincronizaciones externas del perfil y se conservará el historial de procedencia.</p>');
 if(key==='runDetail'){
  const r=auto.runs.find(x=>x.id===id);
  return dialog('Detalle de ejecución',`<p>${date(r.date)} · ${r.ms} ms · ${r.found} procesados · ${r.added} incorporados · ${r.duplicates} duplicados · ${r.pending} excepciones</p>${r.changes.map(x=>row(profile(x.profileId)?.name,d.labels[x.kind]+' · Completitud '+x.before+'% → '+x.after+'%')).join('')}${r.errors.map(e=>`<p class="status">${E(e)}</p>`).join('')}`);
 }
 const x=auto.reviews.find(r=>r.id===id);
 const sample=[x.record.title,x.record.orcid,x.record.organization,x.record.year,x.record.doi].filter(Boolean).join(' · ');
 return cmd('Resolver excepción',key,`<div class="wide"><p>${E(x.source.label+' · '+x.reason)}</p><p>${E('Propuesta: '+(sample||'Sin campos estructurados'))}</p><p>${E('Evidencia: '+(x.source.evidence||x.source.url||'Sin fragmento disponible'))}</p><p>${E(x.match.reasons.join(' · '))}</p>${x.existing?`<p>${E('Registro existente: '+x.existing.title+' · '+(x.existing.doi||'Sin DOI'))}</p>`:''}${x.hasDocument?href('Descargar archivo original','/api/review-evidence/'+x.id):''}</div>`+
 select('decision','Decisión',[['approve','Aprobar o corregir'],['reject','Rechazar'],['duplicate','Marcar como duplicado'],['defer','Posponer'],['confirm','Solicitar confirmación']],'','Seleccionar',true)+select('profileId','Perfil de destino',choices,x.match.profileId||'')+
 (x.kind==='identity'?'':text('title','Título corregido',x.record.title)+select('kind','Categoría',editable().map(k=>[k,d.labels[k]]),x.kind)+select('projectId','Proyecto institucional, si corresponde',projectOptions(),x.record.projectId))+area('note','Motivo o corrección'),{id});
}
function showRoster(){
 const p=rosterPreview;
 const valid=p.entries.filter(x=>!x.errors.length&&!x.duplicate).length;
 const options=p.headers.map((h,i)=>[String(i),h||'Columna '+(i+1)]);
 dialog('Vista previa de trabajadores',`<p>${valid} listos para crear · ${p.entries.filter(x=>x.duplicate).length} duplicados · ${p.entries.filter(x=>x.errors.length).length} con errores.</p><details><summary>Corregir correspondencia de columnas</summary>${form('rosterMapping',Object.entries(p.fields).map(([key,index])=>select(key,p.labels[key],options,String(index),'Sin asignar')).join(''),'Revalidar columnas')}</details><div class="table-wrap"><table><thead><tr><th>Fila</th><th>Nombre</th><th>Área</th><th>Estado</th></tr></thead><tbody>${p.entries.slice(0,100).map(r=>`<tr><td>${r.row}</td><td>${E(r.p.name)}</td><td>${E(r.p.department)}</td><td>${E(r.errors.join(' · ')||(r.duplicate?'Duplicado':'Válido'))}</td></tr>`).join('')}</tbody></table></div>${valid?form('rosterCommit','', 'Crear '+valid+' perfiles'):''}`);
}
async function handleRoster(key,node,fd){
 const status=node.querySelector('.status'), submit=node.querySelector('button');
 submit.disabled=true;status.textContent='Procesando planilla…';
 try{
   if(key==='rosterCommit'){
     await save({op:'roster',preview:rosterPreview.id,mapping:rosterPreview.fields});
     rosterPreview=null;return;
   }
   const body=key==='rosterPreview'?{file:await readUpload(fd.get('file'))}:{preview:rosterPreview.id,mapping:Object.fromEntries([...fd].map(([k,v])=>[k,v===''?-1:Number(v)]))};
   rosterPreview=await api('roster-preview',body);
   showRoster();
 }catch(error){status.textContent=error.message;}
 finally{submit.disabled=false;}
}
setInterval(async()=>{
 if(screen!=='automation'||!d||$('dialog')?.open)return;
 try{
  const result=await api('automation');
  if(screen!=='automation'||$('dialog')?.open||JSON.stringify(result)===JSON.stringify(auto))return;
  const content=$('#content'), scroll=window.scrollY;
  if(content&&!content.contains(document.activeElement)){auto=result;content.innerHTML=automation();window.scrollTo(0,scroll);}
 }catch{}
},2200);

function taxonomyTree(){
 const data=taxonomyData?.concepts||[], node=data.find(c=>c.id===nodeTax);
 const level=node?data.filter(c=>c.parents.includes(node.id)):data.filter(c=>c.level===1);
 const rows=level.map(c=>row(c.name,c.count+' profesionales únicos',btn('Explorar','taxNode|'+c.id))).join('');
 return panel(node?.name||'Macroáreas institucionales',`<p>${historyTax?'Historial de personas desvinculadas o archivadas.':'Capacidades del personal actual. Las inferencias quedan fuera del conteo.'}</p>${rows||empty('Sin categorías subordinadas.')}${node?`<p>${E(node.description||'')}${node.aliases.length?' · '+E(node.aliases.join(', ')):''}</p><div class="actions">${btn('Todas las macroáreas','taxNode')}${[...new Set([...node.parents,...node.related])].map(id=>btn(data.find(c=>c.id===id)?.name||id,'taxNode|'+id)).join('')}${role('hr','admin')&&screen==='taxonomy'?btn('Editar concepto','taxonomyEdit|'+node.id):''}</div>`:''}`,
 role('hr')?btn(historyTax?'Ver capacidades actuales':'Ver historial de capacidades','taxHistory'):'');
}
function mapIntegrated(){
 return heading('Conocimiento institucional','Mapa Vivo de Capacidades','Explora macroáreas, especialidades y competencias.')+taxonomyTree()+(nodeTax&&!historyTax?`<details class="panel"><summary>Explorar profesionales, proyectos y publicaciones</summary>${mapPage()}</details>`:'');
}
function taxonomyPage(){
 const data=taxonomyData?.concepts||[], external=taxonomyData?.agrovoc||[], metrics=taxonomyData?.metrics;
 const matches=taxSearch?data.filter(c=>[c.name,...c.aliases].some(x=>x.toLowerCase().includes(taxSearch.toLowerCase()))).slice(0,30):[];
 return heading('Normalización institucional','Taxonomía y competencias','Gestiona equivalencias, relaciones e identificadores externos.',btn('Crear o modificar concepto','taxonomyEdit','primary'))+
 `<div class="metrics">${metric('Conceptos activos',data.length,'Jerarquía institucional',3)}${metric('Sinónimos',data.reduce((n,c)=>n+c.aliases.length,0),'Equivalencias textuales',4)}${metric('Consultas FAO',external.length,'Última respuesta conservada',5)}</div>`+panel('Buscar conceptos',form('taxSearch',text('query','Nombre o sinónimo',taxSearch,'search'),'Buscar')+(taxSearch?(matches.map(c=>row(c.name,c.aliases.join(', '),btn('Explorar','taxNode|'+c.id))).join('')||empty('Sin coincidencias.')):''))+(metrics?panel('Calidad del catálogo',tags([metrics.pending+' pendientes',metrics.unclassified+' sin clasificar',metrics.fusions+' fusiones'])):'')+taxonomyTree()+
 panel('AGROVOC · FAO',external.map(x=>`<details><summary>${E(x.term)} · ${x.concept?'Concepto oficial':'Sin coincidencia'}</summary><p>${E(x.concept?.uri||'')}${x.checkedAt?' · '+date(x.checkedAt):''}</p>${x.concept?`<p>${E(x.concept.prefLabel.map(y=>y.lang+' · '+y.value).join(' | '))}</p><p>${E(x.concept.altLabel.map(y=>y.value).join(', '))}</p><p>${x.concept.broader.length} superiores · ${x.concept.narrower.length} inferiores · ${x.concept.related.length} asociados</p>`:''}</details>`).join(''),btn('Actualizar un término','agrovocRefresh'))+
 panel('Historial de taxonomía',(taxonomyData?.history||[]).map(x=>row(x.name,x.action+' · '+date(x.date))).join('')||empty('Sin modificaciones.'));
}
function governancePage(){
 const a=governanceData||{access:[],documents:[],audit:[]};
 const access=a.access.map(x=>row(x.profileName,x.status+' · '+x.purpose,
 role('coordinator')&&x.status==='Aprobada'&&x.expires>Date.now()?href('Descargar ficha autorizada','/api/shared-cv?id='+x.id):
 !role('coordinator')&&['Pendiente','Aprobada'].includes(x.status)?btn('Resolver acceso','decideAccess|'+x.id):'')).join('');
 const expiries=role('hr')?d.profiles.flatMap(p=>[...p.records.training,...p.records.languages].filter(r=>['Próximo a vencer','Vencido','En renovación'].includes(r.validity?.status)).map(r=>row(r.title,p.name+' · '+r.validity.status+' · '+(r.validity.expires||'Sin fecha')))).join(''):'';
 const archives=role('hr')?d.profiles.filter(p=>['Desvinculado','Archivado'].includes(p.employment)).map(p=>row(p.name,p.employment,btn('Ver expediente','open|'+p.id)+btn('Cambiar estado','employment|'+p.id))).join(''):'';
 return heading('Gobernanza','Accesos y documentos','Consulta solicitudes autorizadas y, según tu rol, el estado de los documentos y las credenciales.')+
 panel('Solicitudes de ficha profesional',access||empty('No hay solicitudes.'))+
 (role('hr')?panel('Vencimientos',expiries||empty('No hay vencimientos registrados.'),btn('Configurar recordatorios','expirySettings')+btn('Regla de vigencia','expiryRule'))+
 panel('Procesamiento documental',a.documents.map(x=>row(x.name,x.source+' · '+date(x.date),tag(x.status))).join('')||empty('Sin cargas documentales.'),btn('Importar documentos','go|automation'))+
 panel('Historial laboral',archives||empty('No hay perfiles archivados.'))+
 panel('Auditoría privada',a.audit.map(x=>row(x.action,x.actor+' · '+date(x.date))).join('')||empty('Sin accesos registrados.')):'')+
 (role('admin')?panel('Límites de carga',Object.entries(d.documentLimits).map(([type,max])=>row(type.toUpperCase(),max+' MB',btn('Modificar','docLimits|'+type))).join('')):'');
}
function cvPage(){
 const folders=governanceData?.cvs||[], archive=folders.map(cv=>row(cv.title,(profile(cv.profileId)?.name||'Perfil')+' · '+cv.versions.length+' versiones · '+(cv.funder||'Sin financiadora'),
 btn('Editar','openCv|'+cv.id+'|0')+btn('Duplicar','copyCv|'+cv.id)+href('DOCX','/api/cv-export?format=docx&id='+cv.id)+href('PDF','/api/cv-export?format=pdf&id='+cv.id))).join('');
 const roster=d.profiles.filter(p=>!['Desvinculado','Archivado'].includes(p.employment));
 return heading('Documentos profesionales','CV para convocatorias','Revisa la evidencia disponible antes de adaptar un currículum.')+
 panel('Requisitos de la convocatoria',form('cvAnalyse',(!me()?select('profileId','Profesional',roster.map(p=>[p.id,p.name]),'','Seleccionar',true):'')+
 text('title','Nombre del CV','','text',true)+text('funder','Entidad financiadora')+select('template','Plantilla',[['institutional','Institucional'],['research','Investigación'],['professional','Profesional'],['short','Resumida']],'institutional')+select('language','Idioma de encabezados',[['es','Español'],['en','Inglés']],'es')+
 area('text','Requisitos, uno por línea. Usa “deseable” cuando corresponda.','Obligatorio: experiencia ambiental\nObligatorio: agricultura sostenible\nObligatorio: 5 años de experiencia\nDeseable: proyectos internacionales\nObligatorio: certificación de inglés vigente')+
 '<label class="wide">PDF, DOCX o texto opcional<input type="file" name="file" accept=".pdf,.docx,.txt"></label>','Analizar y preparar CV'))+
 panel('Versiones guardadas',archive||empty('Sin currículums guardados.'));
}
function editor(){
 const cv=cvDraft;
 const matrix=cv.matrix?.length?`<div class="wide table-wrap"><table><thead><tr><th>Requisito</th><th>Estado</th><th>Evidencia y fuente</th></tr></thead><tbody>${cv.matrix.map(x=>`<tr><td>${E(x.text)}<br><small>${x.required?'Obligatorio':'Deseable'}</small></td><td>${E(x.state)}</td><td>${E([x.proof,x.source].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table><p>${cv.matrix.filter(r=>r.required&&r.state==='Cumple').length} de ${cv.matrix.filter(r=>r.required).length} requisitos obligatorios acreditados. La financiadora determina la elegibilidad.</p></div>`:'';
 const versions=cv.versions?.length?`<details class="wide"><summary>Historial</summary>${cv.versions.map((v,i)=>row('Versión '+(cv.versions.length-i),date(v.date)+(v.manual?' · Edición manual':''),btn('Abrir versión','openCv|'+cv.id+'|'+i)+href('DOCX','/api/cv-export?format=docx&id='+cv.id+'&version='+i))).join('')}</details>`:'';
 const tools=`<div class="wide"><p>Las ediciones manuales se registran en el CV. El expediente conserva sus datos originales.</p><div class="actions">${[['heading','Título'],['bold','Negrita'],['italic','Cursiva'],['underline','Subrayado'],['list','Lista'],['table','Tabla'],['page','Salto de página']].map(([v,n])=>btn(n,'cvFormat|'+v)).join('')}${btn('Previsualizar','cvPreviewToggle')}</div></div>`;
 cmd('Editar CV','saveCv',matrix+versions+text('title','Nombre del CV',cv.title,'text',true)+text('funder','Financiadora',cv.funder)+tools+
 `<label class="wide">Contenido editable<textarea name="body" rows="12" required>${E(cv.body)}</textarea></label><div class="wide cv-preview" hidden></div>`,{id:cv.id||'',profileId:cv.profileId||'',original:cv.original||'',template:cv.template||'',language:cv.language||'',requirements:cv.text||''});
}
async function integralAction(key,id,other){
 if(key==='taxNode'){nodeTax=id||'';if(screen==='map'){const c=taxonomyData?.concepts.find(c=>c.id===id);if(c&&d.catalog.includes(c.name))skill=c.name;}return render();}
 if(key==='taxHistory'){historyTax=!historyTax;nodeTax='';return render();}
 if(key==='secureDoc'){const target=await api('document/'+other+'?profile='+id+'&link=1');const a=document.createElement('a');a.href=target.url;a.click();return;}
 if(key==='employment'){const p=profile(id);return cmd('Cambiar estado laboral',key,select('state','Estado',d.employmentStates,p.employment,'Seleccionar',true)+area('reason','Motivo interno'),{id});}
 if(key==='requestAccess')return cmd('Solicitar ficha profesional',key,area('purpose','Finalidad de la solicitud'),{profileId:id});
 if(key==='decideAccess')return cmd('Resolver acceso temporal',key,select('status','Decisión',['Aprobada','Rechazada','Revocada'],'','Seleccionar',true)+`<p class="wide">Al aprobar se autoriza una ficha resumida durante 24 horas.</p>`,{id});
 if(key==='taxonomyEdit'){
  const c=taxonomyData?.concepts.find(x=>x.id===id)||{};
  return cmd('Editar concepto',key,text('name','Nombre',c.name,'text',true)+select('level','Nivel',[['1','Macroárea'],['2','Especialidad'],['3','Competencia específica']],String(c.level||2))+area('description','Descripción',c.description)+text('aliases','Sinónimos separados por comas')+text('parents','Identificadores de superiores',c.parents?.join(', '))+text('related','Identificadores de relacionados')+text('merge','Fusionar con el nombre de otro concepto')+check('inactive','1','Desactivar concepto'));
 }
 if(key==='agrovocRefresh')return dialog('Actualizar AGROVOC',form('agrovocRefresh',select('term','Término',taxonomyData.agrovoc.map(x=>x.term),'','Seleccionar',true),'Consultar FAO'));
 if(key==='expirySettings')return cmd('Recordatorios de vencimiento',key,text('days','Días de anticipación, separados por comas',d.validitySettings.join(', '),'text',true));
 if(key==='expiryRule')return cmd('Crear o modificar regla',key,text('id','Identificador permanente','','text',true)+text('title','Tipo de credencial','','text',true)+text('issuer','Emisor','','text',true)+text('source','Fuente oficial','','url',true)+text('months','Meses de vigencia','','number',true)+select('base','Fecha de referencia',[['examDate','Fecha de examen'],['issued','Fecha de emisión']],'examDate'));
 if(key==='docLimits')return cmd('Límite de archivo',key,text('size','Máximo en MB',d.documentLimits[id],'number',true),{extension:id});
 if(key==='openCv'||key==='copyCv'){
  const data=governanceData.cvs.find(x=>x.id===id), v=data.versions[Number(other||0)];
  cvDraft={...data,title:key==='copyCv'?data.title+' (copia)':data.title,id:key==='copyCv'?'':id,body:v.body,text:v.requirements,original:v.manual?'':v.body,versions:key==='copyCv'?[]:data.versions};
  return editor();
 }
 if(key==='cvFormat'){
  const field=$('dialog textarea[name=body]'), selected=field.value.slice(field.selectionStart,field.selectionEnd);
  const contents={heading:'\n## '+(selected||'Sección')+'\n',bold:'**'+(selected||'Texto')+'**',italic:'*'+(selected||'Texto')+'*',underline:'__'+(selected||'Texto')+'__',list:'\n- '+(selected||'Elemento')+'\n',table:'\n| Campo | Detalle |\n| '+(selected||'Texto')+' | Valor |\n',page:'\n[salto]\n'};
  field.setRangeText(contents[id],field.selectionStart,field.selectionEnd,'end');field.focus();return;
 }
 if(key==='cvPreviewToggle'){
  const preview=$('dialog .cv-preview'), value=$('dialog textarea[name=body]').value;
  preview.hidden=!preview.hidden;
  preview.innerHTML=value.split('\n').map(line=>line.startsWith('## ')?'<h3>'+E(line.slice(3))+'</h3>':line.startsWith('# ')?'<h2>'+E(line.slice(2))+'</h2>':'<p>'+E(line)+'</p>').join('');
 }
}
async function integralSubmit(key,node,fd){
 const status=node.querySelector('.status'), submit=node.querySelector('button');
 status.textContent='Procesando…';submit.disabled=true;
 try{
  const body=Object.fromEntries(fd);
  if(key==='agrovocRefresh'){await api('agrovoc',body);message='Caché de AGROVOC actualizada.';return render();}
  body.file=fd.get('file')?.size?await readUpload(fd.get('file')):null;
  const result=await api('cv-preview',body);
  cvDraft={...body,...result,original:result.body,profileId:me()?.id||body.profileId};
  editor();
 }catch(error){status.textContent=error.message;}finally{submit.disabled=false;}
}
