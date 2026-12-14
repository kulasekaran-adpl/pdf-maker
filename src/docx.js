import { Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType, Header, Footer, PageNumber, PageBreak, TabStopType } from 'docx';
import { download, filename } from './export';

function textRuns(node) {
  if (node.type === 'text') {
    const marks = node.marks || [];
    return [new TextRun({text:node.text || '', bold:marks.some(m=>m.type==='bold'), italics:marks.some(m=>m.type==='italic'), underline:marks.some(m=>m.type==='underline')?{}:undefined, strike:marks.some(m=>m.type==='strike'), color:marks.find(m=>m.type==='textStyle')?.attrs?.color?.replace('#','')})];
  }
  if (node.type === 'hardBreak') return [new TextRun({break:1})];
  return (node.content || []).flatMap(textRuns);
}
function convertNode(node, images, listType) {
  if (node.type === 'table') return [new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:(node.content || []).map(row=>new TableRow({children:(row.content || []).map(cell=>{const children=(cell.content || []).flatMap(child=>convertNode(child,images));return new TableCell({children:children.length ? children : [new Paragraph('')]});})}))})];
  if (node.type === 'bulletList' || node.type === 'orderedList') return (node.content || []).flatMap(item=>(item.content || []).flatMap(child=>convertNode(child,images,node.type)));
  if (node.type === 'blockquote') return (node.content || []).flatMap(child=>convertNode(child,images));
  if (node.type === 'pageBreak') return [new Paragraph({children:[new PageBreak()]})];
  if (node.type === 'horizontalRule') return [new Paragraph({text:'────────────────────────'})];
  if (node.type === 'image') { const image=images.get(node); return [new Paragraph({children:[new ImageRun({type:'png',data:image.data,transformation:{width:image.width,height:image.height},altText:{title:node.attrs?.alt || 'Image',description:node.attrs?.alt || 'Image',name:node.attrs?.alt || 'Image'}})]})]; }
  if (node.type === 'paragraph' || node.type === 'heading') return [new Paragraph({children:textRuns(node),heading:node.type==='heading'?({1:HeadingLevel.HEADING_1,2:HeadingLevel.HEADING_2,3:HeadingLevel.HEADING_3}[node.attrs?.level] || HeadingLevel.HEADING_3):undefined,bullet:listType==='bulletList'?{level:0}:undefined,numbering:listType==='orderedList'?{reference:'ordered',level:0}:undefined,alignment:({center:AlignmentType.CENTER,right:AlignmentType.RIGHT,justify:AlignmentType.JUSTIFIED})[node.attrs?.textAlign],spacing:{after:160}})];
  return (node.content || []).flatMap(child=>convertNode(child,images));
}
async function prepareImages(json) {
  const nodes=[]; const walk=node=>{if(node.type==='image')nodes.push(node);(node.content || []).forEach(walk);}; walk(json);
  const images=new Map();
  await Promise.all(nodes.map(node=>new Promise((resolve,reject)=>{
    const image=new Image(); image.onload=()=>{try{const rawWidth=Number(node.attrs?.width),rawHeight=Number(node.attrs?.height);const requestedWidth=Number.isFinite(rawWidth)&&rawWidth>0?rawWidth:image.naturalWidth;const requestedHeight=Number.isFinite(rawHeight)&&rawHeight>0?rawHeight:(requestedWidth*image.naturalHeight/image.naturalWidth);const scale=Math.min(1,600/requestedWidth,800/requestedHeight);const width=Math.max(1,Math.round(requestedWidth*scale)),height=Math.max(1,Math.round(requestedHeight*scale));const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').drawImage(image,0,0,width,height);const binary=atob(canvas.toDataURL('image/png').split(',')[1]);const data=Uint8Array.from(binary,c=>c.charCodeAt(0));images.set(node,{data,width,height});resolve();}catch{reject(new Error('Could not embed an image. Use an image inserted from your device.'));}}; image.onerror=()=>reject(new Error('Could not load an image for Word export.')); image.src=node.attrs?.src || '';
  })));
  return images;
}
export async function exportDocx(json,title,settings) {
  const logoNode=settings && settings.logo && ((settings.showHeader&&settings.showLogo)||(settings.showFooter&&settings.showFooterLogo)) ? {type:'image',attrs:{src:settings.logo,alt:'ADPL logo'}} : null;
  const imageTree=logoNode ? {type:'doc',content:[...(json.content || []),logoNode]} : json;
  const images=await prepareImages(imageTree);const children=(json.content || []).flatMap(node=>convertNode(node,images));
  const makeLogo=()=>{const image=images.get(logoNode);const scale=Math.min(1,40/image.width,22/image.height);return new ImageRun({type:'png',data:image.data,transformation:{width:Math.max(1,Math.round(image.width*scale)),height:Math.max(1,Math.round(image.height*scale))}});};
  const margin=settings?.margin==='narrow'?567:settings?.margin==='wide'?1474:1134;
  const usableWidth=(settings?.pageSize==='Letter'?12240:11906)-2*margin;
  const header=settings?.showHeader ? new Header({children:[new Paragraph({tabStops:[{type:TabStopType.RIGHT,position:usableWidth}],children:[...(settings.showLogo&&logoNode?[makeLogo(),new TextRun('  ')]:[]),new TextRun({text:settings.headerLeft ?? 'ADPL DOCS',bold:true}),new TextRun(`\t${settings.headerRight ?? settings.headerText ?? ''}`)]})]}) : undefined;
  const footer=settings?.showFooter ? new Footer({children:[new Paragraph({children:[...(settings.showFooterLogo&&logoNode?[makeLogo(),new TextRun('  ')]:[]),new TextRun(`${settings.footerText}    ${settings.footerRight}`),...(settings.showPageNumbers?[new TextRun('    '),new TextRun({children:[PageNumber.CURRENT,' / ',PageNumber.TOTAL_PAGES]})]:[])]})]}) : undefined;
  const page=settings ? {size:settings.pageSize==='Letter'?{width:12240,height:15840}:{width:11906,height:16838},margin:{top:margin,bottom:margin,left:margin,right:margin}} : undefined;
  const doc=new Document({numbering:{config:[{reference:'ordered',levels:[{level:0,format:'decimal',text:'%1.',alignment:AlignmentType.START}]}]},sections:[{properties:page?{page}:undefined,headers:header?{default:header}:undefined,footers:footer?{default:footer}:undefined,children:children.length?children:[new Paragraph('')]}]});
  download(await Packer.toBlob(doc),`${filename(title)}.docx`,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
