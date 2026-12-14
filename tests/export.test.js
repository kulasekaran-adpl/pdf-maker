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
