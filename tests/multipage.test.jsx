// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App';
import { TEMPLATES, makeAIKit, guidanceForDocument } from '../src/templates';
import { normalizeDocument } from '../src/documentModel';

beforeEach(()=>{localStorage.clear();vi.spyOn(window,'confirm').mockReturnValue(true);});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const content=()=>document.querySelector('.editor-content .tiptap')?.textContent || '';

describe('multi-page documents and AI handoff',()=>{
  it('provides nine templates and a ten-page structured AI proposal',()=>{
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(8);
    const kit=makeAIKit();expect(kit.format).toBe('adpl-docs');expect(kit.version).toBe(3);expect(kit.document.pages).toHaveLength(10);
    expect(kit.document.pages[0].kind).toBe('cover');expect(kit.document.pages[0].content.startsWith('<img')).toBe(true);
    expect(kit.document.pages.some(p=>p.content.includes('<table>'))).toBe(true);
    expect(kit.document.pages[9].content).toContain('data:image/png');
    expect(kit.ai_instructions.instructions.join(' ')).toContain('HTML string');
    expect(normalizeDocument(kit.document).pages).toHaveLength(10);
    expect(guidanceForDocument({title:'Report',pages:[{},{}]}).instructions.join(' ')).toContain('all 2 pages');
  });
  it('keeps legacy header text as the right-side header on import',()=>{
    const doc=normalizeDocument({title:'Legacy',content:'<p>Text</p>',settings:{headerText:'Legacy right'}});
    expect(doc.settings.headerLeft).toBe('ADPL DOCS');expect(doc.settings.headerRight).toBe('Legacy right');
  });
  it('adds an editable logo to a page without replacing its content',async()=>{
    const {container}=render(<App/>);fireEvent.click(screen.getByRole('button',{name:/02.*Executive summary/i}));
    await waitFor(()=>expect(content()).toContain('Executive summary'));
    fireEvent.click(screen.getByRole('button',{name:'Insert logo at top of page'}));
    const page=container.querySelector('.editor-content .tiptap');expect(page.firstElementChild.tagName).toBe('IMG');expect(page.textContent).toContain('Executive summary');
    fireEvent.click(screen.getByTitle('Next page'));fireEvent.click(screen.getByRole('button',{name:/02.*Executive summary/i}));
    await waitFor(()=>expect(container.querySelector('.editor-content .tiptap').firstElementChild.tagName).toBe('IMG'));
  });
  it('lets users select and edit the logo image on the cover',async()=>{
    const {container}=render(<App/>);const image=container.querySelector('.editor-content .tiptap img');
    expect(image).toBeTruthy();fireEvent.click(image,{button:0});
    await waitFor(()=>expect(screen.getByLabelText('Image width in pixels')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Image width in pixels'),{target:{value:'140'}});
    expect(container.querySelector('.editor-content .tiptap img').getAttribute('width')).toBe('140');
    fireEvent.change(screen.getByLabelText('Image description'),{target:{value:'Updated logo'}});
    expect(container.querySelector('.editor-content .tiptap img').getAttribute('alt')).toBe('Updated logo');
  });
  it('replaces a selected cover image without adding a second image',async()=>{
    const {container}=render(<App/>);fireEvent.click(container.querySelector('.editor-content .tiptap img'));
    fireEvent.click(screen.getByRole('button',{name:'Replace'}));
    const file=new File(['example image bytes'],'replacement.png',{type:'image/png'});
    fireEvent.change(container.querySelector('input[type="file"][accept^="image/"]'),{target:{files:[file]}});
    await waitFor(()=>expect(container.querySelector('.editor-content .tiptap img')?.getAttribute('alt')).toBe('replacement.png'));
    expect(container.querySelectorAll('.editor-content .tiptap img')).toHaveLength(1);
  });
  it('navigates, duplicates, reorders, and deletes pages',async()=>{
    render(<App/>);
    expect(document.querySelectorAll('.print-page')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button',{name:/02.*Executive summary/i}));
    await waitFor(()=>expect(content()).toContain('Executive summary'));
    fireEvent.click(screen.getByTitle('Duplicate page'));
    await waitFor(()=>expect(screen.getByLabelText('Page name').value).toBe('Executive summary copy'));
    expect(document.querySelectorAll('.print-page')).toHaveLength(11);
    fireEvent.click(screen.getByTitle('Move page up'));
    expect(screen.getByText('PAGE 02 / 11')).toBeTruthy();
    fireEvent.click(screen.getByTitle('Delete page'));
    expect(document.querySelectorAll('.print-page')).toHaveLength(10);
  });
  it('retains edits on the correct page after switching',async()=>{
    render(<App/>);fireEvent.click(screen.getByRole('button',{name:'Insert table'}));fireEvent.click(screen.getByTitle('Next page'));
    await waitFor(()=>expect(content()).toContain('Executive summary'));
    fireEvent.click(screen.getByRole('button',{name:/01.*Cover/i}));
    await waitFor(()=>expect(document.querySelector('.editor-content table')).toBeTruthy());
  });
  it('applies editable header, footer, logo and page numbering across all pages',async()=>{
    const {container}=render(<App/>);
    fireEvent.change(screen.getByLabelText('Header left'),{target:{value:'ADPL CONSULTING'}});
    fireEvent.change(screen.getByLabelText('Header right'),{target:{value:'CLIENT COPY'}});
    fireEvent.change(screen.getByLabelText('Footer left'),{target:{value:'ADPL Consulting'}});
    fireEvent.change(screen.getByLabelText('Footer right'),{target:{value:'Internal review'}});
    fireEvent.click(screen.getByRole('switch',{name:'Footer logo'}));
    fireEvent.click(screen.getByRole('switch',{name:'Footer logo'}));
    const pages=container.querySelectorAll('.print-page');
    expect(pages).toHaveLength(10);expect(pages[9].textContent).toContain('CLIENT COPY');expect(pages[9].textContent).toContain('ADPL CONSULTING');expect(pages[9].textContent).toContain('ADPL Consulting');expect(pages[9].textContent).toContain('Internal review');expect(pages[9].textContent).toContain('10 / 10');expect(pages[9].querySelector('.page-footer img')).toBeTruthy();
    await waitFor(()=>expect(JSON.parse(localStorage.getItem('adpl-docs-workspace-v2')).documents[0].settings.footerText).toBe('ADPL Consulting'));
  });
  it('imports an AI-edited proposal without losing pages, formatting or images',async()=>{
    const {container}=render(<App/>); const kit=makeAIKit();
    kit.document.pages[1].content='<h1>Client proposal</h1><p><strong>New content</strong></p><table><tbody><tr><th><p>Item</p></th></tr><tr><td><p>Value</p></td></tr></tbody></table><img src="data:image/png;base64,aGVsbG8=" alt="Example">';
    const file=new File([JSON.stringify(kit)],'ai.json',{type:'application/json'});file.text=async()=>JSON.stringify(kit);
    fireEvent.change(container.querySelector('input[accept=".json,application/json"]'),{target:{files:[file]}});
    await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('10-page document imported'));
    fireEvent.click(screen.getByRole('button',{name:/02.*Executive summary/i}));
    await waitFor(()=>expect(content()).toContain('Client proposal'));
    expect(container.querySelector('.editor-content table')).toBeTruthy();expect(container.querySelector('.editor-content img')?.getAttribute('src')).toContain('data:image/png');
  });
  it('exports all pages with editable branding in the JSON backup',async()=>{
    URL.createObjectURL=vi.fn(()=> 'blob:backup');URL.revokeObjectURL=vi.fn();vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
    render(<App/>);fireEvent.change(screen.getByLabelText('Footer left'),{target:{value:'ADPL client team'}});fireEvent.change(screen.getByLabelText('Header left'),{target:{value:'Client name'}});fireEvent.change(screen.getByLabelText('Header right'),{target:{value:'Project code'}});
    fireEvent.click(screen.getByRole('button',{name:'Export'}));fireEvent.click(screen.getByRole('button',{name:/JSON backup/i}));
    const blob=URL.createObjectURL.mock.calls[0][0];const text=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsText(blob);});
    const backup=JSON.parse(text);expect(backup.version).toBe(3);expect(backup.document.pages).toHaveLength(10);expect(backup.document.settings.footerText).toBe('ADPL client team');expect(backup.document.settings.headerLeft).toBe('Client name');expect(backup.document.settings.headerRight).toBe('Project code');expect(backup.document.pages[9].content).toContain('data:image/png');expect(backup.ai_instructions.fields['document.pages']).toBeTruthy();
  });
  it('exports the full proposal to a page-aware Word document',async()=>{
    const {unzipSync,strFromU8}=await import('fflate');
    class MockImage {constructor(){this.naturalWidth=500;this.naturalHeight=304;}set src(value){queueMicrotask(()=>this.onload());}}
    vi.stubGlobal('Image',MockImage);URL.createObjectURL=vi.fn(()=> 'blob:word');URL.revokeObjectURL=vi.fn();vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
    render(<App/>);fireEvent.click(screen.getByRole('button',{name:'Export'}));fireEvent.click(screen.getByRole('button',{name:/Word document/i}));
    await waitFor(()=>expect(URL.createObjectURL).toHaveBeenCalledOnce());const blob=URL.createObjectURL.mock.calls[0][0];
    const bytes=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(new Uint8Array(reader.result));reader.onerror=reject;reader.readAsArrayBuffer(blob);});
    const files=unzipSync(bytes),xml=strFromU8(files['word/document.xml']);
    expect(xml).toContain('Business proposal');expect(xml).toContain('Executive summary');expect(xml).toContain('Investment');expect(xml).toContain('Next steps');
    expect((xml.match(/<w:pageBreakBefore/g)||[]).length).toBe(9);expect(xml).toContain('w:val="69"');expect(files['word/header1.xml']).toBeTruthy();expect(files['word/footer1.xml']).toBeTruthy();
    vi.unstubAllGlobals();
  });
  it('opens AI handoff and provides a downloadable template',()=>{
    URL.createObjectURL=vi.fn(()=> 'blob:kit');URL.revokeObjectURL=vi.fn();vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
    render(<App/>);fireEvent.click(screen.getAllByRole('button',{name:'AI handoff'})[0]);
    expect(screen.getByText('RECOMMENDED PROMPT')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:/Download AI template/i}));expect(URL.createObjectURL).toHaveBeenCalledOnce();
  });
});
