/* Sepelios Morón · integración WEB_CMS sobre demo aprobada 5a493e5.
   No requiere servidor ni compilación. En caso de error de lectura preserva el diseño base.
*/
(() => {
'use strict';
const SPREADSHEET='13VRy5XxuwpejxwIn72xihGrk2g1x2bmYeLX-oZwNfSk';
const GID='266301715';
const ANGEL='https://sepelioselangel.com.ar/';
const CSV=`https://docs.google.com/spreadsheets/d/${SPREADSHEET}/gviz/tq?tqx=out:csv&gid=${GID}`;
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const serviceDefs=[
 ['cremacion',/cremac/i],['velatorio',/velator/i],['traslado',/traslad/i],
 ['flores',/flora|flore/i],['cementerios',/cementer/i],['personalizada',/personaliz/i]
];
const fallback={servicio:new Map([
 ['cremacion',{titulo:'Cremaciones',mostrar:true,orden:1}],
 ['velatorio',{titulo:'Salas velatorias',mostrar:false,orden:2}],
 ['traslado',{titulo:'Traslados nacionales e internacionales',mostrar:true,orden:3}],
 ['flores',{titulo:'Servicios florales',mostrar:true,orden:4}],
 ['cementerios',{titulo:'Gestión en cementerios',mostrar:true,orden:5}],
 ['personalizada',{titulo:'Atención personalizada',mostrar:true,orden:6}]
 ]),faq:new Map(),seccion:new Map(),config:new Map(),seo:new Map(),zona:new Map(),social:new Map(),imagen:new Map(),precio:new Map()};
let cms=fallback, loaded=false, scheduled=false, running=false;
function csvRows(input){
 const res=[];let row=[],field='',quoted=false;
 input=String(input).replace(/^\uFEFF/,'');
 for(let i=0;i<input.length;i++){
  const ch=input[i];
  if(quoted){if(ch==='"'&&input[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}
  else if(ch==='"') quoted=true;
  else if(ch===','){row.push(field);field='';}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(field);if(row.some(x=>x!==''))res.push(row);row=[];field='';}
  else field+=ch;
 }
 if(quoted)throw Error('CSV con comillas sin cerrar');
 if(field.length||row.length){row.push(field);res.push(row);}
 return res;
}
function readCms(input){
 const rows=csvRows(input);const header=rows.shift().map(x=>normalize(x));
 const col=name=>header.indexOf(name);
 for(const name of ['tipo','id','campo','valor','mostrar','orden'])if(col(name)<0)throw Error('Falta columna WEB_CMS: '+name);
 const result={servicio:new Map(),faq:new Map(),seccion:new Map(),config:new Map(),seo:new Map(),zona:new Map(),social:new Map(),imagen:new Map(),precio:new Map()};
 for(const row of rows){
  const tipoOriginal=normalize(row[col('tipo')]),tipo=tipoOriginal==='image'?'imagen':tipoOriginal,id=String(row[col('id')]||'').trim(),campo=normalize(row[col('campo')]);
  if(!result[tipo]||!id||!campo)continue;
  const key=tipo==='config'?id+'|'+campo:id;
  const item=result[tipo].get(key)||{id};
  item[campo]=String(row[col('valor')]??'').trim();
  const urlColumn=['enlace / url','enlace_url','enlace','url'].map(col).find(i=>i>=0);
  const url=urlColumn==null?'':String(row[urlColumn]??'').trim();
  if(url)item.enlace=url;
  const visible=normalize(row[col('mostrar')])!=='no';
  // La visibilidad del servicio o sección la decide su fila 'titulo',
  // no la última fila (precio, imagen, descripción, etc.) del mismo ID.
  if(tipo==='servicio'||tipo==='seccion'){
   if(campo==='titulo'||item.mostrar==null)item.mostrar=visible;
  }else item.mostrar=visible;
  item.orden=Number(row[col('orden')])||999;
  result[tipo].set(key,item);
 }
 if(!result.servicio.size)throw Error('No se encontraron servicios en WEB_CMS');
 return result;
}
const update=(el,text)=>{if(el&&text!=null&&el.textContent!==text)el.textContent=text;};
function canShow(item){return item?.mostrar!==false;}
function serviceId(el){
 if(el.dataset.cmsId)return el.dataset.cmsId;
 const title=normalize(el.querySelector('h3,.card__title')?.textContent);
 return serviceDefs.find(([,re])=>re.test(title))?.[0]||null;
}
function getSorted(map){return [...map.values()].sort((a,b)=>(a.orden||999)-(b.orden||999));}
function services(){
 const wrap=document.querySelector('#servicios .services-grid');if(!wrap)return;
 for(const card of [...wrap.children]){if(!(card instanceof HTMLElement))continue;const id=serviceId(card);if(id&&!card.dataset.cmsId)card.dataset.cmsId=id;}
 const cards=new Map([...wrap.children].filter(x=>x.dataset.cmsId).map(x=>[x.dataset.cmsId,x]));
 const all=getSorted(cms.servicio);
 for(const item of all){
  let card=cards.get(item.id);
  if(!card){
   const prototype=[...cards.values()].find(x=>x.dataset.cmsId==='cremacion')||wrap.querySelector('article');
   if(!prototype)continue;
   card=prototype.cloneNode(true);
   card.dataset.cmsId=item.id;card.classList.remove('reveal');
   wrap.appendChild(card);cards.set(item.id,card);
  }
  if(item.titulo)update(card.querySelector('h3'),item.titulo);
  if(item.descripcion)update(card.querySelector('p'),item.descripcion);
  card.hidden=!canShow(item)||normalize(item.visible_en_servicios)==='no';
  if(card.hidden){card.style.display='none';}else if(card.style.display==='none'){card.style.removeProperty('display');}
  card.dataset.cmsOrder=String(item.orden||999);
 }
 // Si un servicio ya no figura en el CMS, se oculta, sin borrarlo del DOM.
 for(const [id,card] of cards)if(!cms.servicio.has(id)){card.hidden=true;card.style.display='none';}
 const expected=all.map(x=>cards.get(x.id)).filter(Boolean);
 const current=[...wrap.children].filter(x=>expected.includes(x));
 if(expected.some((el,i)=>current[i]!==el))for(const card of expected)wrap.appendChild(card);
}
function faqId(text){
 const t=normalize(text);
 if(/velator/.test(t))return 'velatorios';if(/cremac/.test(t))return 'cremaciones';
 if(/24 horas/.test(t))return 'horarios';if(/traslad/.test(t))return 'traslados';
 if(/precio|presupuesto/.test(t))return 'presupuesto';if(/ubicad|donde est/.test(t))return 'ubicacion';return null;
}
function faqs(){
 const wrap=document.querySelector('#preguntas .faq-list');if(!wrap)return;
 if(!cms.faq.size){for(const node of wrap.children){if(/velator/i.test(node.querySelector('.faq-q')?.textContent||'')){node.hidden=true;node.style.display='none';}}return;}
 const nodes=new Map();
 for(const el of [...wrap.children]){
  if(!(el instanceof HTMLElement))continue;
  const id=el.dataset.cmsId||faqId(el.querySelector('.faq-q,button')?.textContent);
  if(id){el.dataset.cmsId=id;nodes.set(id,el);}
 }
 for(const item of getSorted(cms.faq)){
  let node=nodes.get(item.id);
  if(!node){
   // Mantener el acordeón original de React; para FAQs nuevas se crea un acordeón HTML independiente.
   node=document.createElement('div');node.className='faq-item cms-faq';node.dataset.cmsId=item.id;
   const button=document.createElement('button');button.type='button';button.className='faq-q';
   const body=document.createElement('div');body.className='faq-a';body.style.maxHeight='0';
   const p=document.createElement('p');body.appendChild(p);node.append(button,body);
   button.addEventListener('click',()=>{const open=node.classList.toggle('open');body.style.maxHeight=open?'400px':'0';});
   wrap.appendChild(node);nodes.set(item.id,node);
  }
  const q=node.querySelector('.faq-q,button');
  if(node.classList.contains('cms-faq'))update(q,item.pregunta||item.id);
  else if(q&&item.pregunta){
    // Conservar iconos visuales del acordeón nativo.
    const text=[...q.childNodes].find(x=>x.nodeType===Node.TEXT_NODE);
    if(text&&text.textContent.trim()!==item.pregunta)text.textContent=item.pregunta;
  }
  update(node.querySelector('.faq-a p'),item.respuesta||'');
  let shown=canShow(item);
  // Una FAQ de velatorios nunca se exhibe mientras el servicio velatorio está deshabilitado.
  if(item.id==='velatorios'&&!canShow(cms.servicio.get('velatorio')))shown=false;
  node.hidden=!shown;node.style.display=shown?'':'none';
 }
 for(const [id,node] of nodes)if(!cms.faq.has(id)){node.hidden=true;node.style.display='none';}
 const expected=getSorted(cms.faq).map(x=>nodes.get(x.id)).filter(Boolean);
 const current=[...wrap.children].filter(x=>expected.includes(x));
 if(expected.some((el,i)=>current[i]!==el))for(const node of expected)wrap.appendChild(node);
}
function configRow(field){return cms.config.get('site|'+field);}
function configValue(field){const row=configRow(field);return row?.[field]??'';}
function safeHttps(input){
 try{
  const raw=String(input||'').trim();
  if(!raw)return '';
  const url=new URL(raw,window.location.origin);
  if(url.protocol!=='https:')return '';
  return url.href;
 }catch(_){return '';}
}
function priceVisible(item){return canShow(item)&&normalize(item?.precio_mostrar||'si')!=='no';}
function pricing(){
 const wrap=document.querySelector('#precios .pricing-grid');if(!wrap)return;
 for(const el of [...wrap.children]){
  const label=normalize(el.querySelector('.price-card__name')?.textContent);
  const id=el.dataset.cmsPriceId||(/velator/.test(label)?'velatorio':/cremac/.test(label)?'cremacion':/traslad/.test(label)?'traslado':null);
  if(!id)continue;
  el.dataset.cmsPriceId=id;
  const item=cms.servicio.get(id);
  const shown=priceVisible(item);
  el.hidden=!shown;el.style.display=shown?'':'none';
  if(!shown)continue;
  if(item?.titulo)update(el.querySelector('.price-card__name'),item.titulo);
  if(item?.descripcion)update(el.querySelector('.price-card__desc'),item.descripcion);
  const value=item?.precio||configValue('precio_'+id);
  if(value){
   update(el.querySelector('.price-card__value b'),value);
   // El CSS original distingue un importe real de un texto descriptivo:
   // --precio aplica el tamaño grande (22–32 px), color bordó y negrita.
   const monetary=/\d/.test(value)&&(/\$|\b(?:ARS|USD)\b/i.test(value)||/^\s*\d[\d.,]*\s*$/.test(value));
   const priceBox=el.querySelector('.price-card__value');
   priceBox?.classList.toggle('price-card__value--precio',monetary);
   // La cremación muestra el importe sin el icono de reloj.
   // El contenedor original ya centra el contenido cuando es un precio.
   if(id==='cremacion'&&monetary)priceBox?.querySelector('svg')?.remove();
  }
  // La celda vacía del CMS indica que NO debe mostrarse un subtexto.
  // Usar ?? (y no ||) para que un valor vacío no reactive un texto anterior.
  const subtitle=item?.precio_subtexto??configValue('precio_'+id+'_subtexto');
  const small=el.querySelector('.price-card__value small');
  if(small){
   update(small,subtitle);
   small.hidden=!subtitle;
   small.style.display=subtitle?'':'none';
  }
  if(item?.precio_destacada!=null)el.classList.toggle('is-featured',normalize(item.precio_destacada)==='si');
  const message=item?.whatsapp_consulta||configValue('wa_msg_'+id+'_consulta');
  const phone=String(configValue('whatsapp_numero')||'').replace(/\D/g,'');
  const cta=el.querySelector('a.btn[href*="wa.me"]');
  if(cta&&message&&/^[1-9]\d{8,14}$/.test(phone)){
   const href='https://wa.me/'+phone+'?text='+encodeURIComponent(message);
   if(cta.href!==href)cta.href=href;
  }
 }
 const note=configValue('precio_nota');
 if(note)update(document.querySelector('#precios .pricing-note'),note);
}
function socials(){
 const contact=[...document.querySelectorAll('.footer__top > div')].find(x=>/contacto/i.test(x.querySelector('h4')?.textContent||''));
 const list=contact?.querySelector('ul');if(!list)return;
 const socials=sortVisible(cms.social);
 const instagram=list.querySelector('a[href*="instagram.com"]');
 if(!cms.social.size)return;
 const original=instagram?.closest('li')||list.querySelector('li[data-cms-instagram-original]');
 if(original)original.dataset.cmsInstagramOriginal='1';
 const desired=new Set();
 for(const item of socials){
  const href=safeHttps(item.enlace||item.url);
  if(!href)continue;
  const id=normalize(item.id);
  desired.add(id);
  const label=item.titulo||item.nombre||item.id;
  if(id==='instagram'&&original){
   if(original.hidden)original.hidden=false;
   if(original.style.display==='none')original.style.removeProperty('display');
   const anchor=original.querySelector('a');
   if(anchor&&anchor.href!==href)anchor.href=href;
   if(anchor){const node=[...anchor.childNodes].find(x=>x.nodeType===Node.TEXT_NODE);if(node)update(node,label);else anchor.appendChild(document.createTextNode(label));}
   continue;
  }
  let node=[...list.querySelectorAll('li[data-cms-social]')].find(li=>li.dataset.cmsSocial===id);
  if(!node){node=document.createElement('li');node.dataset.cmsSocial=id;const a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';node.appendChild(a);list.appendChild(node);}
  const a=node.querySelector('a');
  if(a.href!==href)a.href=href;
  update(a,label);
 }
 if(original&&!desired.has('instagram')){original.hidden=true;original.style.display='none';}
 for(const li of list.querySelectorAll('li[data-cms-social]'))if(!desired.has(li.dataset.cmsSocial))li.remove();
}
function sortVisible(map){return [...map.values()].filter(x=>x.mostrar!==false).sort((a,b)=>(a.orden||999)-(b.orden||999));}
function emailContact(){
 const row=configRow('email');
 const email=String(configValue('email')||'').trim();
 const valid=row?.mostrar!==false&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
 const contact=[...document.querySelectorAll('.footer__top > div')].find(x=>/contacto/i.test(x.querySelector('h4')?.textContent||''));
 const list=contact?.querySelector('ul');
 let li=list?.querySelector('li[data-cms-email]');
 const lines=document.querySelector('#contacto .contact-lines');
 let line=lines?.querySelector('[data-cms-email-line]');
 if(!valid){li?.remove();line?.remove();return;}
 if(list){
  if(!li){li=document.createElement('li');li.dataset.cmsEmail='1';const a=document.createElement('a');li.appendChild(a);list.appendChild(li);}
  const a=li.querySelector('a');a.href='mailto:'+email;update(a,email);
 }
 if(lines){
  if(!line){
   line=document.createElement('div');line.className='cline';line.dataset.cmsEmailLine='1';
   const icon=document.createElement('span');icon.className='cline__ic';icon.textContent='✉';
   const body=document.createElement('div');body.className='cline__body';
   const label=document.createElement('label');label.textContent='Correo electrónico';
   const a=document.createElement('a');body.append(label,a);line.append(icon,body);lines.appendChild(line);
  }
  const a=line.querySelector('a');a.href='mailto:'+email;update(a,email);
 }
}
function images(){
 const byId={
  logo:'.brand__mark, .footer__brand img',
  hero:'.hero__media img',
  atencion24:'img[alt*="Atención 24"]',
  instalaciones:'img[alt*="Sala de atención"]',
  frente:'img[alt="Frente de Sepelios Morón en M. Sarratea 383"]',
  cobertura:'img[alt*="Mapa de cobertura"]'
 };
 for(const [id,selector] of Object.entries(byId)){
  const item=cms.imagen.get(id);
  // Las versiones viejas de la hoja no traen estas filas: conservar la web aprobada.
  if(!item)continue;
  const visible=item.mostrar!==false;
  const url=visible?safeHttps(item.enlace||item.url):'';
  for(const img of document.querySelectorAll(selector)){
   if(!img.dataset.cmsOriginalSrc)img.dataset.cmsOriginalSrc=img.getAttribute('src')||'';
   if(!img.dataset.cmsImageFallbackInstalled){
    img.dataset.cmsImageFallbackInstalled='1';
    img.addEventListener('error',()=>{
     const original=img.dataset.cmsOriginalSrc;
     if(original&&img.getAttribute('src')!==original)img.setAttribute('src',original);
    });
   }
   // Mostrar = NO oculta la imagen; SI la muestra con la URL indicada o la original.
   img.hidden=!visible;
   if(!visible){if(img.style.display!=='none')img.style.display='none';continue;}
   if(img.style.display==='none')img.style.removeProperty('display');
   const intended=url||img.dataset.cmsOriginalSrc;
   if(intended&&img.getAttribute('src')!==intended)img.setAttribute('src',intended);
  }
 }
}
function updateHeroTitle(node, fullTitle, emphasized) {
 if(!node||!fullTitle)return;
 const title=String(fullTitle).trim();
 const fragment=String(emphasized||'').trim();
 const index=fragment?title.toLocaleLowerCase('es').indexOf(fragment.toLocaleLowerCase('es')):-1;
 if(index<0){
  if(node.textContent!==title||node.querySelector('em'))node.textContent=title;
  return;
 }
 const match=title.slice(index,index+fragment.length);
 if(node.textContent===title&&node.querySelectorAll('em').length===1&&node.querySelector('em').textContent===match)return;
 const em=document.createElement('em');em.textContent=match;
 node.replaceChildren(document.createTextNode(title.slice(0,index)),em,document.createTextNode(title.slice(index+fragment.length)));
}
function sections(){
 const selectors={hero:'.hero',servicios:'#servicios',confianza:'#confianza',instalaciones:'#instalaciones',proceso:'#proceso',cobertura:'#cobertura',precios:'#precios',preguntas:'#preguntas',contacto:'#contacto'};
 for(const item of cms.seccion.values()){
  const sec=document.querySelector(selectors[item.id]);if(!sec)continue;
  if(!canShow(item)){sec.hidden=true;sec.style.display='none';continue;}
  sec.hidden=false;if(sec.style.display==='none')sec.style.removeProperty('display');
  // Solamente el título y descripción de secciones explícitamente mapeadas.
  if(item.id==='hero'){
   updateHeroTitle(sec.querySelector('h1'),item.titulo,item.destacado);
   update(sec.querySelector('.hero__sub'),item.descripcion);
  }else{
   update(sec.querySelector('h2'),item.titulo);
   const subtitle=sec.querySelector('.section-head > p');
   if(subtitle&&item.descripcion)update(subtitle,item.descripcion);
  }
 }
}
function cleanVelatorioCopy(){
 const disabled=!canShow(cms.servicio.get('velatorio'));
 document.documentElement.classList.toggle('cms-velatorio-disabled',disabled);
 if(!disabled)return;
 const footer=document.querySelector('footer');
 if(footer){
  for(const li of footer.querySelectorAll('li'))if(/velator/i.test(li.textContent))li.style.display='none';
  for(const p of footer.querySelectorAll('p')){
   if(!/velator/i.test(p.textContent))continue;
   const original=p.dataset.cmsOriginal||p.textContent;
   p.dataset.cmsOriginal=original;
   update(p,original.replace(/\s*[,·–-]?\s*(salas? velatorias?|servicios? velatorios?)(\s*[,·–-]?\s*)/gi,', ').replace(/,\s*,/g,',').replace(/,\s*\./g,'.').trim());
  }
 }
 const desc=document.querySelector('meta[name="description"]');
 if(desc&&/velator/i.test(desc.content))desc.content=desc.content.replace(/\s*[,·–-]?\s*(salas? velatorias?|servicios? velatorios?)(\s*[,·–-]?\s*)/gi,', ').replace(/,\s*,/g,',').replace(/,\s*\./g,'.');
}
function angelLink(){
 // La referencia a El Ángel forma parte de la tarjeta de contacto aprobada,
 // justo debajo de la dirección y antes del mapa; nunca suelta en el footer.
 const footer=document.querySelector('footer');
 footer?.querySelector('#cms-el-angel')?.remove(); // quita el agregado anterior
 // El HTML aprobado tiene otro script que crea un enlace al final del footer.
 // Ocultamos SOLO esa referencia: no borrarla evita que el script vuelva a insertarla.
 if(footer){
  for(const link of footer.querySelectorAll('a[href*="sepelioselangel.com.ar"]')){
   const paragraph=link.closest('p');
   if(paragraph&&footer.contains(paragraph)){
    paragraph.hidden=true;
    paragraph.style.setProperty('display','none','important');
   }else link.style.setProperty('display','none','important');
  }
 }
 const card=document.querySelector('#contacto .contact-card, .contact-card');
 if(!card)return;
 const title=card.querySelector('h3');
 const address=title?.nextElementSibling;
 if(!title||!address)return;
 let ref=card.querySelector('#cms-el-angel');
 if(!ref){
  ref=document.createElement('p');
  ref.id='cms-el-angel';
  ref.className='contact-card__headquarters';
  ref.style.cssText='margin:10px 0 14px;padding:2px 0 2px 11px;border-left:2px solid #c8ad85;font-size:11px;line-height:1.5;color:#777';
  const prefix=document.createElement('span');prefix.textContent='Sucursal de ';
  const anchor=document.createElement('a');
  anchor.href=ANGEL;anchor.target='_blank';anchor.rel='noopener noreferrer';
  anchor.textContent='Sepelios El Ángel ↗';
  anchor.style.cssText='font-weight:700;color:#682a27;text-decoration:none';
  const detail=document.createElement('span');
  detail.textContent='Casa principal · Darwin 1353 · Villa Bosch';
  detail.style.cssText='display:block;font-size:10px;margin-top:1px';
  ref.append(prefix,anchor,detail);
  address.insertAdjacentElement('afterend',ref);
 }
 const anchor=ref.querySelector('a');
 if(anchor&&anchor.href!==ANGEL)anchor.href=ANGEL;
}
function apply(){if(running)return;running=true;try{services();faqs();pricing();sections();socials();emailContact();images();cleanVelatorioCopy();angelLink();}catch(err){console.error('[Morón CMS] Error al dibujar CMS',err);}finally{running=false;}}
function queue(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;apply();});}
window.MoronCMS={getState:()=>({version:'v4-20261127',loaded,serviceCount:cms.servicio.size,services:[...cms.servicio.values()].map(s=>({id:s.id,mostrar:s.mostrar,orden:s.orden}))}),parseCsv:csvRows,parseCms:readCms,refresh:()=>fetchData()};
async function fetchData(){
 try{
  const response=await fetch(CSV,{cache:'no-store',redirect:'follow'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const text=await response.text();
  if(/^\s*<!doctype|^\s*<html/i.test(text))throw Error('Google devolvió HTML; revisar acceso público/publicación de WEB_CMS');
  cms=readCms(text);loaded=true;console.info('[Morón CMS] WEB_CMS cargado:',cms.servicio.size,'servicios');queue();
 }catch(error){loaded=false;console.error('[Morón CMS] WEB_CMS no disponible. Se conserva la versión aprobada sin velatorios.',error);queue();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{queue();fetchData();});else{queue();fetchData();}
// Reaplica el CMS si React modifica o reemplaza nodos dinámicos, sin reescribir los mismos datos.
const observer=new MutationObserver(records=>{if(running)return;if(records.some(r=>r.type==='childList'&&([...r.addedNodes].some(n=>n.nodeType===1&&!n.closest?.('#cms-el-angel')))))queue();});
observer.observe(document.documentElement,{childList:true,subtree:true});
})();