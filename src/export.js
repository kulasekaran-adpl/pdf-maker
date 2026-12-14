import DOMPurify from 'dompurify';

export function filename(title) { return (title.trim().replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'document').slice(0, 80); }
export function download(data, name, type) {
  const blob = data instanceof Blob ? data : new Blob([data], {type});
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function cleanHTML(html) { return DOMPurify.sanitize(html, { ADD_ATTR: ['target'], ALLOW_DATA_ATTR: false }); }
function markdownNode(node, depth = 0) {
  if (node.type === 'text') { let text = node.text || ''; for (const m of node.marks || []) { if(m.type === 'bold') text=`**${text}**`; if(m.type === 'italic') text=`*${text}*`; if(m.type === 'strike') text=`~~${text}~~`; if(m.type === 'code') text='`'+text+'`'; if(m.type === 'link') text=`[${text}](${m.attrs.href})`; } return text; }
  const inner = (node.content || []).map(n => markdownNode(n, depth)).join('');
  if(node.type === 'heading') return `${'#'.repeat(node.attrs?.level || 1)} ${inner}\n\n`;
  if(node.type === 'paragraph') return `${inner}\n\n`;
  if(node.type === 'hardBreak') return '  \n';
  if(node.type === 'horizontalRule') return '---\n\n';
  if(node.type === 'image') return `![${node.attrs?.alt || ''}](${node.attrs?.src || ''})\n\n`;
  if(node.type === 'bulletList' || node.type === 'orderedList') return (node.content || []).map((item,i)=>`${'  '.repeat(depth)}${node.type === 'bulletList' ? '-' : `${i+1}.`} ${(item.content || []).map(n=>markdownNode(n,depth+1)).join('').trim()}\n`).join('')+'\n';
  if(node.type === 'blockquote') return inner.trim().split('\n').map(s=>`> ${s}`).join('\n')+'\n\n';
  if(node.type === 'table') return (node.content || []).map((r,i)=>'| '+(r.content || []).map(c=>markdownNode(c,depth).trim().replace(/\n/g,' ')).join(' | ')+' |\n'+(i===0?'| '+(r.content || []).map(()=>'---').join(' | ')+' |\n':'')).join('')+'\n';
  return inner;
}
export function exportMarkdown(json) { return markdownNode(json).trim()+'\n'; }
