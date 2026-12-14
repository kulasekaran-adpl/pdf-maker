// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../src/App';

const containerOrPage = () => document.querySelector('.editor-content .tiptap')?.textContent || '';

beforeEach(() => { localStorage.clear(); vi.spyOn(window, 'confirm').mockReturnValue(true); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('ADPL Docs workspace', () => {
  it('opens a real proposal with the supplied company logo', async () => {
    render(<App />);
    expect(screen.getByAltText('ADPL logo').getAttribute('src')).toContain('adpl-logo.png');
    expect(screen.getByRole('textbox', { name: 'Document name' }).value).toBe('Business proposal');
    expect(containerOrPage()).toContain('Business proposal');
    expect(screen.getByRole('toolbar', { name: 'Text formatting' })).toBeTruthy();
  });
  it('creates and switches between documents without replacing the original', async () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /new document/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /meeting notes/i }));
    expect(screen.getByRole('textbox', { name: 'Document name' }).value).toBe('Meeting notes');
    expect(await screen.findByText('Action items')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Documents /i }));
    fireEvent.click(screen.getByRole('button', { name: /^business proposal/i }));
    expect(screen.getByRole('textbox', { name: 'Document name' }).value).toBe('Business proposal');
    await waitFor(() => expect(containerOrPage()).toContain('Business proposal'));
  });
  it('inserts an editable table and can change its structure', async () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Insert table' }));
    await waitFor(() => expect(container.querySelector('.editor-content .tiptap table')).toBeTruthy());
    expect(container.querySelectorAll('.editor-content .tiptap table tr').length).toBe(3);
    fireEvent.click(screen.getByRole('button', { name: '+ Row' }));
    expect(container.querySelectorAll('.editor-content .tiptap table tr').length).toBe(4);
  });
  it('updates page settings and saves them to local storage', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Paper size'), { target: { value: 'Letter' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Document header' }));
    expect(screen.getByRole('switch', { name: 'Document header' }).getAttribute('aria-checked')).toBe('false');
    await waitFor(() => { const workspace=JSON.parse(localStorage.getItem('adpl-docs-workspace-v2')); expect(workspace.documents[0].settings.pageSize).toBe('Letter'); expect(workspace.documents[0].settings.showHeader).toBe(false); });
  });
  it('exposes real export options and invokes browser printing', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /export/i }));
    fireEvent.click(screen.getByRole('button', { name: /PDF document/i }));
    expect(print).toHaveBeenCalledOnce();
  });
  it('imports a legacy JSON document without overwriting the existing one', async () => {
    const { container } = render(<App />);
    const input=container.querySelector('input[accept=".json,application/json"]');
    const backup={name:'Legacy',title:'Legacy project',subtitle:'A previous document',sections:[{title:'Summary',body:'<p>Imported content</p>'}]};
    const file=new File([JSON.stringify(backup)],'legacy.json',{type:'application/json'});
    // jsdom's File does not implement text in all supported versions.
    file.text=async()=>JSON.stringify(backup);
    fireEvent.change(input,{target:{files:[file]}});
    await waitFor(() => expect(containerOrPage()).toContain('Imported content'));
    expect(screen.getByRole('textbox', { name: 'Document name' }).value).toBe('Legacy project');
    fireEvent.click(screen.getByRole('button', { name: /^Documents /i }));
    expect(screen.getByRole('button', { name: /^business proposal/i })).toBeTruthy();
  });
});
