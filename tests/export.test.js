// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { cleanHTML, exportMarkdown, filename } from '../src/export';
import { exportDocx } from '../src/docx';

describe('document exports', () => {
  it('sanitizes imported HTML and filenames', () => {
    const html = cleanHTML('<p onclick="alert(1)">Safe</p><script>alert(1)</script><a href="javascript:alert(1)">link</a>');
    expect(html).toContain('Safe');
    expect(html).not.toContain('script');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('javascript:');
    expect(filename('   /My document!.  ')).toBe('My-document');
  });
  it('converts headings, rich text and lists into Markdown', () => {
    const json={type:'doc',content:[{type:'heading',attrs:{level:1},content:[{type:'text',text:'Title'}]},{type:'paragraph',content:[{type:'text',text:'Important',marks:[{type:'bold'}]}]},{type:'bulletList',content:[{type:'listItem',content:[{type:'paragraph',content:[{type:'text',text:'Item'}]}]}]}]};
    expect(exportMarkdown(json)).toContain('# Title');
    expect(exportMarkdown(json)).toContain('**Important**');
    expect(exportMarkdown(json)).toContain('- Item');
  });
  it('generates a Word file with paragraphs and tables', async () => {
    const create=vi.fn(()=> 'blob:test'); const revoke=vi.fn(); URL.createObjectURL=create; URL.revokeObjectURL=revoke;
    const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
    const json={type:'doc',content:[{type:'heading',attrs:{level:1},content:[{type:'text',text:'Report'}]},{type:'table',content:[{type:'tableRow',content:[{type:'tableCell',content:[{type:'paragraph',content:[{type:'text',text:'Value'}]}]}]}]}]};
    await exportDocx(json,'Report');
    expect(create).toHaveBeenCalledOnce(); expect(create.mock.calls[0][0]).toBeInstanceOf(Blob); expect(click).toHaveBeenCalledOnce(); click.mockRestore();
  });
});

it('includes page breaks and shared branding in the Word package', async () => {
  const { unzipSync, strFromU8 } = await import('fflate');
  class MockImage {
    constructor(){this.naturalWidth=100;this.naturalHeight=60;}
    set src(value){this._src=value;queueMicrotask(()=>this.onload());}
  }
  vi.stubGlobal('Image', MockImage);
  const context=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn()});
  const data=vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockReturnValue('data:image/png;base64,aGVsbG8=');
  URL.createObjectURL=vi.fn(()=> 'blob:test');URL.revokeObjectURL=vi.fn();const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  const doc={type:'doc',content:[{type:'image',attrs:{src:'data:image/png;base64,aGVsbG8=',alt:'Cover logo',width:50}},{type:'paragraph',content:[{type:'text',text:'First page'}]},{type:'pageBreak'},{type:'paragraph',content:[{type:'text',text:'Second page'}]}]};
  await exportDocx(doc,'Multi-page',{logo:'data:image/png;base64,aGVsbG8=',showHeader:true,showLogo:true,showFooter:true,showFooterLogo:true,showPageNumbers:true,headerLeft:'LEFT HEADER',headerRight:'RIGHT HEADER',footerText:'FOOTER TEXT',footerRight:'CONFIDENTIAL',pageSize:'A4',margin:'normal'});
  const blob=URL.createObjectURL.mock.calls[0][0];
  const bytes=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(new Uint8Array(reader.result));reader.onerror=reject;reader.readAsArrayBuffer(blob);});
  const files=unzipSync(bytes);const xml=strFromU8(files['word/document.xml']);
  expect(xml).toContain('First page');expect(xml).toContain('Second page');expect(xml).toContain('w:type="page"');expect(xml).toContain('cx="476250"');
  expect(Object.keys(files).some(k=>k.startsWith('word/media/'))).toBe(true);
  expect(strFromU8(files['word/header1.xml'])).toContain('LEFT HEADER');expect(strFromU8(files['word/header1.xml'])).toContain('RIGHT HEADER');
  expect(strFromU8(files['word/footer1.xml'])).toContain('FOOTER TEXT');
  click.mockRestore();context.mockRestore();data.mockRestore();vi.unstubAllGlobals();
});

it('preserves page-aware cover styling, table grid, links, and correctly positioned headers and footers', async () => {
  const { unzipSync, strFromU8 } = await import('fflate');
  const { default: logo } = await import('../public/adpl-logo.png?inline');
  class MockImage { constructor(){this.naturalWidth=500;this.naturalHeight=304;} set src(value){this._src=value;queueMicrotask(()=>this.onload());} }
  vi.stubGlobal('Image',MockImage);
  URL.createObjectURL=vi.fn(()=> 'blob:layout');URL.revokeObjectURL=vi.fn();
  const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  const text=(t,marks)=>({type:'text',text:t,...(marks?{marks}:{})});
  const cell=(value,width,type='tableCell')=>({type,attrs:{colwidth:[width]},content:[{type:'paragraph',content:[text(value)]}]});
  const pages=[
    {kind:'cover',content:{type:'doc',content:[{type:'image',attrs:{src:logo,alt:'ADPL logo',width:100}},{type:'paragraph',content:[text('ADPL / DOCUMENT STUDIO')]},{type:'heading',attrs:{level:1},content:[text('Proposal')]},{type:'paragraph',content:[text('Cover subtitle')]}]}},
    {kind:'standard',content:{type:'doc',content:[{type:'table',content:[{type:'tableRow',content:[cell('Left',100,'tableHeader'),cell('Right',200,'tableHeader')]}]},{type:'paragraph',attrs:{textAlign:'center'},content:[text('Link',[{type:'link',attrs:{href:'https://example.com'}}])]}]}},
    {kind:'standard',content:{type:'doc',content:[{type:'blockquote',content:[{type:'paragraph',content:[text('Quote')]}]}]}},
  ];
  await exportDocx({pages},'Proposal',{logo,showHeader:true,showLogo:true,showFooter:true,showFooterLogo:true,showPageNumbers:true,headerLeft:'ADPL',headerRight:'PROJECT',footerText:'LEFT',footerRight:'RIGHT',pageSize:'A4',margin:'normal',accent:'#097dc2'});
  const blob=URL.createObjectURL.mock.calls[0][0];const bytes=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(new Uint8Array(reader.result));reader.onerror=reject;reader.readAsArrayBuffer(blob);});
  const files=unzipSync(bytes),xml=strFromU8(files['word/document.xml']),styles=strFromU8(files['word/styles.xml']);
  const header=strFromU8(files['word/header1.xml']),footer=strFromU8(files['word/footer1.xml']);
  expect(xml).toContain('w:val="69"'); // 46px cover title, not Word's default heading
  expect(xml).toContain('w:val="center"');expect(xml).toContain('w:pageBreakBefore');expect(xml).toContain('w:type="page"');
  expect(xml).toContain('w:tblGrid');expect(xml).toContain('w:gridCol');expect(xml).toContain('w:fill="F1F6F8"');
  expect(xml).toContain('w:hyperlink');expect(strFromU8(files['word/_rels/document.xml.rels'])).toContain('https://example.com');
  expect(styles).toContain('DM Sans');
  const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  for(const [xmlContent,left,right] of [[header,'ADPL','PROJECT'],[footer,'LEFT','RIGHT']]) {
    const doc=new DOMParser().parseFromString(xmlContent,'application/xml');const cells=Array.from(doc.getElementsByTagNameNS(ns,'tc'));
    expect(cells).toHaveLength(2);expect(cells[0].textContent).toContain(left);expect(cells[0].textContent).not.toContain(right);expect(cells[1].textContent).toContain(right);
    const jc=cells[1].getElementsByTagNameNS(ns,'jc')[0];expect(jc.getAttributeNS(ns,'val')).toBe('right');
  }
  expect(footer).toContain('PAGE');expect(footer).toContain('NUMPAGES');
  expect(xml).toMatch(/w:color="097dc2"/i);expect(xml).toContain('w:sz="24"');
  const documentMedia=Object.keys(files).find(k=>k.startsWith('word/media/'));expect(files[documentMedia].length).toBeGreaterThan(1000);
  click.mockRestore();vi.unstubAllGlobals();
});

it('keeps footer text in separate cells when page numbering is disabled', async () => {
  const {unzipSync,strFromU8}=await import('fflate');
  URL.createObjectURL=vi.fn(()=> 'blob:footer');URL.revokeObjectURL=vi.fn();const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  const doc={pages:[{kind:'standard',content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Body'}]}]}}]};
  await exportDocx(doc,'Document',{showHeader:false,showFooter:true,showPageNumbers:false,footerText:'LEFT LABEL',footerRight:'RIGHT LABEL',pageSize:'Letter',margin:'wide'});
  const blob=URL.createObjectURL.mock.calls[0][0];const bytes=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(new Uint8Array(reader.result));reader.onerror=reject;reader.readAsArrayBuffer(blob);});
  const files=unzipSync(bytes),footer=strFromU8(files['word/footer1.xml']);
  const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',parsed=new DOMParser().parseFromString(footer,'application/xml');const cells=Array.from(parsed.getElementsByTagNameNS(ns,'tc'));
  expect(cells).toHaveLength(2);expect(cells[0].textContent).toContain('LEFT LABEL');expect(cells[1].textContent).toContain('RIGHT LABEL');
  expect(cells[1].getElementsByTagNameNS(ns,'jc')[0].getAttributeNS(ns,'val')).toBe('right');expect(footer).not.toContain('NUMPAGES');expect(files['word/header1.xml']).toBeUndefined();
  click.mockRestore();
});
