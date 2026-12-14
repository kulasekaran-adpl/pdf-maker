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
