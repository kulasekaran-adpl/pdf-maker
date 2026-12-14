import {
  Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, Table, TableRow,
  TableCell, WidthType, AlignmentType, Header, Footer, PageNumber, PageBreak,
  BorderStyle, LineRuleType, TableLayoutType, ExternalHyperlink,
} from 'docx';
import { download, filename } from './export';

// The editor's page dimensions and typography are specified in CSS pixels at 96 dpi.
// DOCX stores page and paragraph measurements in twips (15 twips per CSS pixel).
const px = value => Math.round(value * 15);
const COLORS = { body:'34475B', heading:'1D3044', muted:'8191A0', border:'D4DFE6', header:'AAB7C1', tableHeader:'F1F6F8' };
const FONTS = { body:'DM Sans', heading:'Manrope' };
const safeColor = (value, fallback) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.slice(1) : fallback;
const takePageBreak = context => { const pending=context.breakState?.pending || false; if(context.breakState) context.breakState.pending=false; return pending; };
const alignment = value => ({left:AlignmentType.LEFT,center:AlignmentType.CENTER,right:AlignmentType.RIGHT,justify:AlignmentType.JUSTIFIED})[value];
const lineSpacing = (line, after=0, before=0) => ({line:px(line),lineRule:LineRuleType.AT_LEAST,after:px(after),before:px(before)});

function inlineRuns(node, style = {}) {
  if (node.type === 'hardBreak') return [new TextRun({break:1, ...style})];
  if (node.type !== 'text') return (node.content || []).flatMap(child => inlineRuns(child, style));
  const marks = node.marks || [];
  const has = name => marks.some(mark => mark.type === name);
  const textColor = safeColor(marks.find(mark => mark.type === 'textStyle')?.attrs?.color, style.color);
  const link = marks.find(mark => mark.type === 'link')?.attrs?.href;
  const validLink = typeof link === 'string' && /^(https?:\/\/|mailto:)/i.test(link);
  const highlight = marks.find(mark => mark.type === 'highlight');
  const run = new TextRun({
    ...style, text:node.text || '', bold:has('bold') || style.bold, italics:has('italic') || style.italics,
    strike:has('strike'), underline:has('underline') || validLink ? {} : undefined,
    color:validLink && textColor === style.color ? '087DBB' : textColor,
    shading:highlight ? {fill:safeColor(highlight.attrs?.color,'FAF594')} : undefined,
    font:has('code') ? 'Courier New' : style.font,
  });
  return validLink ? [new ExternalHyperlink({link,children:[run]})] : [run];
}

function paragraphStyle(node, context) {
  const heading = node.type === 'heading' ? Math.min(3,Math.max(1,node.attrs?.level || 1)) : 0;
  let run = {font:FONTS.body,size:20,color:COLORS.body}; // 13px ≈ 9.75pt
  let spacing = lineSpacing(23.4,14);
  if (heading) {
    const styles = {1:{size:47,before:0,after:12,line:40},2:{size:26,before:20,after:10,line:23},3:{size:21,before:10,after:8,line:19}};
    const h = styles[heading];run={font:FONTS.heading,size:h.size,bold:true,color:COLORS.heading};spacing=lineSpacing(h.line,h.after,h.before);
  }
  if (node.type === 'paragraph' && context.previous?.type === 'heading' && context.previous.attrs?.level === 1) {
    run={font:FONTS.body,size:21,color:COLORS.muted};spacing=lineSpacing(25,38);
  }
  if (context.cover) {
    if (heading === 1) {run={font:FONTS.heading,size:69,bold:true,color:COLORS.heading};spacing=lineSpacing(53,12);}
    if (node.type === 'paragraph' && context.previous?.type === 'heading' && context.previous.attrs?.level === 1) {run={font:FONTS.body,size:26,color:COLORS.muted};spacing=lineSpacing(27,38,15);}
    if (node.type === 'paragraph' && context.firstCoverParagraph) {run={font:FONTS.body,size:15,bold:true,color:context.accent};spacing=lineSpacing(18,65);}
  }
  if (context.inTable) {spacing=lineSpacing(23.4,0);if(context.tableHeader)run={...run,bold:true};}
  if (context.list) spacing=lineSpacing(23.4,5);
  if (context.quote) {run={...run,color:'77899A'};spacing=lineSpacing(23.4,14);}
  if (context.cover && context.index===0 && !context.inTable) spacing={...spacing,before:(spacing.before||0)+px(12)};
  return {run,spacing,heading};
}

function convertTable(node, context) {
  const rows=node.content || [];
  const columnCount=Math.max(1,...rows.map(row=>(row.content || []).reduce((sum,cell)=>sum+(Number(cell.attrs?.colspan)||1),0)));
  const shouldBreak=takePageBreak(context);
  const firstRow=rows.find(row=>(row.content || []).length===columnCount && (row.content || []).every(cell=>(Number(cell.attrs?.colspan)||1)===1));
  const proportions=firstRow?.content.map(cell=>Number(cell.attrs?.colwidth?.[0])||0);
  const hasWidths=proportions?.every(width=>width>0);
  const weights=hasWidths?proportions:Array(columnCount).fill(1);
  const total=weights.reduce((sum,width)=>sum+width,0);
  const columnWidths=weights.map(width=>Math.floor(context.usableWidth*width/total));
  columnWidths[columnWidths.length-1]+=context.usableWidth-columnWidths.reduce((sum,width)=>sum+width,0);
  const border={style:BorderStyle.SINGLE,size:4,color:COLORS.border};
  const table = new Table({
    width:{size:context.usableWidth,type:WidthType.DXA}, columnWidths, layout:TableLayoutType.FIXED,
    margins:{top:px(8),bottom:px(8),left:px(8),right:px(8)},
    borders:{top:border,bottom:border,left:border,right:border,insideHorizontal:border,insideVertical:border},
    rows:rows.map(row=>{let column=0;return new TableRow({children:(row.content || []).map(cell=>{
      const span=Math.max(1,Number(cell.attrs?.colspan)||1), rowSpan=Math.max(1,Number(cell.attrs?.rowspan)||1);
      const cellWidth=columnWidths.slice(column,column+span).reduce((sum,width)=>sum+width,0) || columnWidths[0];column+=span;
      const innerWidth=Math.max(px(20),cellWidth-2*px(8));
      const children=(cell.content || []).flatMap(child=>convertNode(child,{...context,usableWidth:innerWidth,inTable:true,tableHeader:cell.type==='tableHeader',breakState:{pending:false},list:null,previous:null}));
      return new TableCell({children:children.length ? children : [new Paragraph('')],width:{size:cellWidth,type:WidthType.DXA},columnSpan:span>1?span:undefined,rowSpan:rowSpan>1?rowSpan:undefined,shading:cell.type==='tableHeader'?{fill:COLORS.tableHeader}:undefined});
    })});}),
  });
  // A break paragraph is needed when a table is the first element on an authored page.
  return shouldBreak ? [new Paragraph({children:[new PageBreak()],spacing:lineSpacing(1,0)}),table] : [table];
}

function convertNode(node, context) {
  if (node.type === 'table') return convertTable(node,context);
  if (node.type === 'bulletList' || node.type === 'orderedList') {
    const level=Math.min(8,context.list ? context.list.level+1 : 0);
    const instance=++context.counter.value;
    const list={type:node.type,level,instance};
    return (node.content || []).flatMap(item=>(item.content || []).flatMap(child=>convertNode(child,{...context,list,previous:null})));
  }
  if (node.type === 'blockquote') return (node.content || []).flatMap(child=>convertNode(child,{...context,quote:true}));
  if (node.type === 'pageBreak') { takePageBreak(context); return [new Paragraph({children:[new PageBreak()],spacing:lineSpacing(1,0)})]; }
  if (node.type === 'horizontalRule') return [new Paragraph({pageBreakBefore:takePageBreak(context),spacing:lineSpacing(1,20,20),border:{bottom:{style:BorderStyle.SINGLE,size:context.cover?12:4,color:context.cover?context.accent:'E2E8ED',space:1}}})];
  if (node.type === 'image') {
    const image=context.images.get(node),scale=Math.min(1,(context.usableWidth/15)/image.width);
    const width=Math.max(1,Math.round(image.width*scale)),height=Math.max(1,Math.round(image.height*scale));
    return [new Paragraph({pageBreakBefore:takePageBreak(context),spacing:lineSpacing(height,context.cover&&context.index===0?24:18,context.cover&&context.index===0?12:0),children:[new ImageRun({type:image.type,data:image.data,transformation:{width,height},altText:{title:node.attrs?.alt || 'Image',description:node.attrs?.alt || 'Image',name:node.attrs?.alt || 'Image'}})]})];
  }
  if (node.type === 'paragraph' || node.type === 'heading') {
    const {run,spacing,heading}=paragraphStyle(node,context);
    return [new Paragraph({
      pageBreakBefore:takePageBreak(context), children:inlineRuns(node,run), spacing, alignment:alignment(node.attrs?.textAlign),
      heading:heading ? ({1:HeadingLevel.HEADING_1,2:HeadingLevel.HEADING_2,3:HeadingLevel.HEADING_3})[heading] : undefined,
      keepNext:heading>0, indent:context.quote?{left:px(16)}:context.cover&&heading===1?{right:Math.max(0,context.usableWidth-px(510))}:context.cover&&node.type==='paragraph'&&context.previous?.type==='heading'&&context.previous.attrs?.level===1?{right:Math.max(0,context.usableWidth-px(490))}:undefined,
      border:context.quote?{left:{style:BorderStyle.SINGLE,size:18,color:context.accent,space:8}}:undefined,
      bullet:context.list?.type==='bulletList'?{level:context.list.level}:undefined,
      numbering:context.list?.type==='orderedList'?{reference:'ordered',level:context.list.level,instance:context.list.instance}:undefined,
    })];
  }
  return (node.content || []).flatMap(child=>convertNode(child,context));
}

function decodeImage(src) {
  const match=typeof src==='string' && src.match(/^data:image\/(png|jpeg);base64,([a-z0-9+/=]+)$/i);
  if(!match)return null;
  const binary=atob(match[2]);return {type:match[1].toLowerCase()==='jpeg'?'jpg':'png',data:Uint8Array.from(binary,char=>char.charCodeAt(0))};
}
async function prepareImages(pages, logoNode, maxWidth) {
  const nodes=[];const walk=node=>{if(node.type==='image')nodes.push(node);(node.content || []).forEach(walk);};
  pages.forEach(page=>walk(page.content));if(logoNode)nodes.push(logoNode);
  const images=new Map();
  await Promise.all(nodes.map(node=>new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>{try{
      const rawWidth=Number(node.attrs?.width),rawHeight=Number(node.attrs?.height);
      const requestedWidth=Number.isFinite(rawWidth)&&rawWidth>0?rawWidth:image.naturalWidth;
      const requestedHeight=Number.isFinite(rawHeight)&&rawHeight>0?rawHeight:requestedWidth*image.naturalHeight/image.naturalWidth;
      const scale=Math.min(1,maxWidth/requestedWidth);
      const width=Math.max(1,Math.round(requestedWidth*scale)),height=Math.max(1,Math.round(requestedHeight*scale));
      // Keep original PNG/JPEG bytes instead of degrading them to the displayed size.
      let output=decodeImage(node.attrs?.src);
      if(!output){const ratio=Math.min(1,2048/image.naturalWidth,2048/image.naturalHeight);const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);output=decodeImage(canvas.toDataURL('image/png'));}
      if(!output)throw new Error('Unsupported image');
      images.set(node,{...output,width,height});resolve();
    }catch{reject(new Error('Could not embed an image. Use an image inserted from your device.'));}};
    image.onerror=()=>reject(new Error('Could not load an image for Word export.'));image.src=node.attrs?.src || '';
  })));
  return images;
}

// Accept the page-aware form from the editor; retain the old single-document API for callers.
export async function exportDocx(input,title,settings={}) {
  const pages=Array.isArray(input.pages) ? input.pages : [{kind:'standard',content:input}];
  const pageWidth=settings.pageSize==='Letter'?12240:11906, pageHeight=settings.pageSize==='Letter'?15840:16838;
  const margin=settings.margin==='narrow'?px(48):settings.margin==='wide'?px(100):px(75);
  const usableWidth=pageWidth-2*margin, accent=safeColor(settings.accent,'097DC2');
  const logoNode=settings.logo && ((settings.showHeader&&settings.showLogo)||(settings.showFooter&&settings.showFooterLogo)) ? {type:'image',attrs:{src:settings.logo,alt:'ADPL logo'}} : null;
  const images=await prepareImages(pages,logoNode,usableWidth/15);
  const counter={value:0};
  const children=pages.flatMap((page,pageIndex)=>{
    let coverParagraphSeen=false;
    const nodes=page.content?.content || [];
    const breakState={pending:pageIndex>0};
    // CSS page decorations are not part of the editor HTML. Recreate the cover's
    // accent as an editable paragraph border rather than relying on floating shapes.
    const coverBand=page.kind==='cover' ? [new Paragraph({pageBreakBefore:takePageBreak({breakState}),keepNext:true,spacing:lineSpacing(1,8),border:{bottom:{style:BorderStyle.SINGLE,size:24,color:accent,space:0}}})] : [];
    if(!nodes.length)return [...coverBand,new Paragraph({pageBreakBefore:takePageBreak({breakState}),spacing:lineSpacing(23.4,14)})];
    return [...coverBand,...nodes.flatMap((node,index)=>{
      const firstCoverParagraph=page.kind==='cover' && node.type==='paragraph' && !coverParagraphSeen;
      if(node.type==='paragraph')coverParagraphSeen=true;
      return convertNode(node,{cover:page.kind==='cover',firstCoverParagraph,index,previous:nodes[index-1],breakState,images,usableWidth,accent,counter});
    })];
  });
  const makeLogo=()=>{const image=images.get(logoNode);const scale=Math.min(1,25/image.width,17/image.height);return new ImageRun({type:image.type,data:image.data,transformation:{width:Math.max(1,Math.round(image.width*scale)),height:Math.max(1,Math.round(image.height*scale))}});};
  const headerRun={font:FONTS.body,size:12,bold:true,color:COLORS.header};
  // Google Docs may drop Word tab stops when importing. A fixed two-column,
  // borderless table uses real left/right paragraph alignment in both consumers.
  const makeChromeTable=(leftRuns,rightRuns,isHeader)=>{
    const leftWidth=Math.floor(usableWidth/2),rightWidth=usableWidth-leftWidth;
    const none={style:BorderStyle.NONE,size:0,color:'FFFFFF'};
    const rule={style:BorderStyle.SINGLE,size:4,color:isHeader?'E6EBEF':'E7EDF1'};
    const cell=(width,children,side)=>new TableCell({width:{size:width,type:WidthType.DXA},children:[new Paragraph({alignment:side,spacing:lineSpacing(isHeader?39:17,0),children})]});
    return new Table({width:{size:usableWidth,type:WidthType.DXA},columnWidths:[leftWidth,rightWidth],layout:TableLayoutType.FIXED,indent:{size:0,type:WidthType.DXA},margins:{top:0,bottom:0,left:0,right:0},borders:{top:isHeader?none:rule,bottom:isHeader?rule:none,left:none,right:none,insideHorizontal:none,insideVertical:none},rows:[new TableRow({children:[cell(leftWidth,leftRuns,AlignmentType.LEFT),cell(rightWidth,rightRuns,AlignmentType.RIGHT)]})]});
  };
  const header=settings.showHeader ? new Header({children:[makeChromeTable(
    [...(settings.showLogo&&logoNode?[makeLogo(),new TextRun('  ')]:[]),new TextRun({...headerRun,text:settings.headerLeft ?? 'ADPL DOCS'})],
    [new TextRun({...headerRun,text:settings.headerRight ?? settings.headerText ?? ''})],true)]}) : undefined;
  const footer=settings.showFooter ? new Footer({children:[makeChromeTable(
    [...(settings.showFooterLogo&&logoNode?[makeLogo(),new TextRun('  ')]:[]),new TextRun({...headerRun,text:settings.footerText || ''})],
    [new TextRun({...headerRun,text:settings.footerRight || ''}),...(settings.showPageNumbers?[new TextRun({...headerRun,text:'  ·  '}),new TextRun({...headerRun,children:[PageNumber.CURRENT,' / ',PageNumber.TOTAL_PAGES]})]:[])],false)]}) : undefined;
  const levels=Array.from({length:9},(_,level)=>({level,format:'decimal',text:`%${level+1}.`,alignment:AlignmentType.START,style:{paragraph:{indent:{left:px(23*(level+1)),hanging:px(12)}}}}));
  const doc=new Document({
    styles:{default:{document:{run:{font:FONTS.body,size:20,color:COLORS.body},paragraph:{spacing:lineSpacing(23.4,14)}}}},
    numbering:{config:[{reference:'ordered',levels}]},
    sections:[{properties:{page:{size:{width:pageWidth,height:pageHeight},margin:{left:margin,right:margin,top:px(settings.showHeader?145:56),bottom:px(settings.showFooter?108:36),header:px(56),footer:px(36)}}},headers:header?{default:header}:undefined,footers:footer?{default:footer}:undefined,children:children.length?children:[new Paragraph('')]}],
  });
  download(await Packer.toBlob(doc),`${filename(title)}.docx`,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
