import { cleanHTML } from './export';
import { DEFAULT_SETTINGS } from './templates';
export const MAX_IMPORT_SIZE = 10 * 1024 * 1024;
export const safeText = value => String(value || '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function normalizeSettings(s = {}) {
  const text=(value,fallback)=>typeof value==='string'?value.slice(0,150):fallback;
  return {pageSize:['A4','Letter'].includes(s.pageSize)?s.pageSize:'A4',margin:['normal','narrow','wide'].includes(s.margin)?s.margin:'normal',accent:/^#[a-f0-9]{6}$/i.test(s.accent)?s.accent:DEFAULT_SETTINGS.accent,showHeader:s.showHeader!==false,showFooter:s.showFooter!==false,showLogo:s.showLogo!==false,showFooterLogo:typeof s.showFooterLogo==='boolean'?s.showFooterLogo:DEFAULT_SETTINGS.showFooterLogo,showPageNumbers:s.showPageNumbers!==false,headerLeft:text(s.headerLeft,DEFAULT_SETTINGS.headerLeft),headerRight:text(s.headerRight,text(s.headerText,DEFAULT_SETTINGS.headerRight)),footerText:text(s.footerText,DEFAULT_SETTINGS.footerText),footerRight:text(s.footerRight,DEFAULT_SETTINGS.footerRight),logo:typeof s.logo==='string'&&/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(s.logo)&&s.logo.length<3*1024*1024?s.logo:''};
}
export function normalizeDocument(raw) {
  if(!raw || typeof raw!=='object') throw new Error('This file is not a valid ADPL Docs document.');
  let pages=raw.pages;
  if (!Array.isArray(pages)) {
    let content=raw.content;
    if(typeof content!=='string' && Array.isArray(raw.sections)) content=`<h1>${safeText(raw.title || raw.name || 'Untitled document')}</h1>${raw.subtitle?`<p>${safeText(raw.subtitle)}</p>`:''}`+raw.sections.map(s=>`<h2>${safeText(s.title || '')}</h2>${cleanHTML(String(s.body || ''))}`).join('');
    if(typeof content!=='string')throw new Error('This file does not contain a supported document.');
    pages=[{title:'Page 1',kind:'standard',content}];
  }
  if(!pages.length || pages.length>100 || !pages.every(p=>p && typeof p.content==='string' && p.content.length<=MAX_IMPORT_SIZE))throw new Error('A document must have 1–100 valid pages.');
  let total=0; const ids=new Set(); pages=pages.map((p,i)=>{total+=p.content.length;let id=typeof p.id==='string'?p.id.slice(0,100):crypto.randomUUID();if(!id||ids.has(id))id=crypto.randomUUID();ids.add(id);return {id,title:typeof p.title==='string'?p.title.slice(0,150):`Page ${i+1}`,kind:p.kind==='cover'?'cover':'standard',content:cleanHTML(p.content)};});
  if(total>MAX_IMPORT_SIZE) throw new Error('Document content is too large.');
  return {id:typeof raw.id==='string'?raw.id.slice(0,100):crypto.randomUUID(),title:String(raw.title || raw.name || 'Untitled document').slice(0,150),templateId:typeof raw.templateId==='string'?raw.templateId.slice(0,100):'imported',pages,settings:normalizeSettings(raw.settings || raw),updatedAt:typeof raw.updatedAt==='string'&&!isNaN(Date.parse(raw.updatedAt))?raw.updatedAt:new Date().toISOString()};
}
