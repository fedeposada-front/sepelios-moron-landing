import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const script = fs.readFileSync('moron-web-cms.js', 'utf8');
const csv = [
  'tipo,id,campo,valor,Enlace / URL,mostrar,orden,ayuda',
  'config,site,whatsapp_numero,5491154133407,,SI,0,',
  'config,site,email,contacto@example.com,,SI,0,',
  'seccion,hero,titulo,Cremaciones con atención las 24 horas en Morón y alrededores,,SI,1,',
  'seccion,hero,destacado,24 horas,,SI,1,',
  'servicio,cremacion,titulo,Cremaciones,,SI,1,',
  'servicio,cremacion,descripcion,Servicio de cremación,,SI,1,',
  'servicio,cremacion,precio,$580.000,,SI,1,',
  'servicio,cremacion,precio_subtexto,Consultar por WhatsApp,,SI,1,',
  'servicio,cremacion,precio_mostrar,SI,,SI,1,',
  'servicio,cremacion,precio_destacada,SI,,SI,1,',
  'servicio,cremacion,whatsapp_consulta,Consulta por cremación,,SI,1,',
  'social,instagram,titulo,Instagram,https://www.instagram.com/sepelios_moron/,SI,1,',
  'image,hero,titulo,Foto principal,https://www.sepeliosmoron.com.ar/assets/storefront.png,NO,1,'
].join('\n');
const elements = {
  name: { textContent: 'Cremación' },
  desc: { textContent: 'Descripción anterior' },
  price: { textContent: 'Consultar valor actualizado' },
  small: { textContent: 'Antes', hidden: false, style: {display:''} },
  cta: { href: 'https://wa.me/5491154133407' },
  note: { textContent: '' }
};
const h1 = {
  textContent: 'Título anterior',
  nodes: [],
  querySelector(sel) { return sel === 'em' ? this.nodes.find(n => n.tagName === 'EM') || null : null; },
  querySelectorAll(sel) { return sel === 'em' ? this.nodes.filter(n => n.tagName === 'EM') : []; },
  replaceChildren(...nodes) { this.nodes = nodes; this.textContent = nodes.map(n => n.textContent).join(''); }
};
const hero = {
  hidden: false, style: { display: '' },
  querySelector(sel) {
    if (sel === 'h1') return h1;
    if (sel === '.hero__sub') return elements.desc;
    return null;
  }
};
const toggles = {};
const monetaryStyles = {};
const clockIcon={removed:false,remove(){this.removed=true;}};
const priceBox = { classList: { toggle(key,on){ monetaryStyles[key]=on; } }, querySelector(sel){return sel==='svg'?clockIcon:null;} };
let currentCsv = csv;
const card = {
  dataset: {},
  hidden: false,
  style: { display: '', removeProperty(k) { this[k] = ''; } },
  classList: { toggle(key, on) { toggles[key] = on; } },
  querySelector(sel) {
    return ({
      '.price-card__name': elements.name,
      '.price-card__desc': elements.desc,
      '.price-card__value b': elements.price,
      '.price-card__value': priceBox,
      '.price-card__value small': elements.small,
      'a.btn[href*="wa.me"]': elements.cta
    })[sel] ?? null;
  }
};
const document = {
  readyState: 'complete',
  documentElement: { classList: { toggle() {} } },
  querySelector(sel) {
    if (sel === '.hero') return hero;
    if (sel === '#precios .pricing-grid') return { children: [card] };
    if (sel === '#precios .pricing-note') return elements.note;
    return null;
  },
  querySelectorAll() { return []; },
  createElement(tagName) { return { tagName: tagName.toUpperCase(), textContent: '' }; },
  createTextNode(text) { return { textContent: text }; }
};
const ctx = {
  window: { location: { origin: 'https://www.sepeliosmoron.com.ar' } },
  document, URL, console,
  Node: { TEXT_NODE: 3 },
  HTMLElement: class {},
  MutationObserver: class { observe() {} },
  requestAnimationFrame(fn) { fn(); },
  fetch: async () => ({ ok: true, text: async () => currentCsv }),
  setTimeout
};
vm.runInNewContext(script,ctx);
await new Promise(resolve => setTimeout(resolve, 30));
assert.equal(h1.textContent,'Cremaciones con atención las 24 horas en Morón y alrededores');
assert.equal(h1.querySelector('em').textContent,'24 horas');
assert.equal(elements.price.textContent,'$580.000');
assert.equal(monetaryStyles['price-card__value--precio'],true,'El precio numérico debe usar el estilo grande');
assert.equal(clockIcon.removed,true,'El reloj no debe estar junto al precio de cremación');
assert.equal(elements.name.textContent,'Cremaciones');
assert.equal(elements.desc.textContent,'Servicio de cremación');
assert.equal(elements.small.textContent,'Consultar por WhatsApp');
assert.equal(elements.small.hidden,false);
assert.equal(elements.small.style.display,'');
currentCsv=csv.replace('precio_subtexto,Consultar por WhatsApp','precio_subtexto,');
await ctx.window.MoronCMS.refresh();
assert.equal(elements.small.textContent,'','Celda vacía debe borrar el texto anterior');
assert.equal(elements.small.hidden,true,'Celda vacía debe ocultar el subtexto');
assert.equal(elements.small.style.display,'none');
currentCsv=csv.replace('precio_subtexto,Consultar por WhatsApp','precio_subtexto,Texto nuevo');
await ctx.window.MoronCMS.refresh();
assert.equal(elements.small.textContent,'Texto nuevo','Al agregar subtexto debe volver a mostrarse');
assert.equal(elements.small.hidden,false);
assert.equal(elements.small.style.display,'');
currentCsv=csv;
assert.equal(toggles['is-featured'],true);
assert.equal(elements.cta.href,'https://wa.me/5491154133407?text=Consulta%20por%20cremaci%C3%B3n');
const parsed = ctx.window.MoronCMS.parseCms(csv);
assert.equal(parsed.seccion.get('hero').destacado,'24 horas');
assert.equal(parsed.servicio.get('cremacion').precio,'$580.000');
assert.equal(parsed.social.get('instagram').enlace,'https://www.instagram.com/sepelios_moron/');
assert.equal(parsed.imagen.get('hero').mostrar,false);
assert.equal(parsed.config.get('site|email').email,'contacto@example.com');
currentCsv=csv.replace('precio,$580.000','precio,Consultar valor');
await ctx.window.MoronCMS.refresh();
assert.equal(elements.price.textContent,'Consultar valor');
assert.equal(monetaryStyles['price-card__value--precio'],false,'Los textos descriptivos deben mantener tamaño normal');
console.log('PASS: large currency styling, descriptive price text, service/CTA, CMS and hero highlight');
