# ADPL Docs

A browser-based document studio built with React and Vite. Create polished documents from templates, edit them inline, customize the page, and export to PDF (through your browser's print dialog), DOCX, HTML, plain text, Markdown, or a portable JSON backup. Documents are saved automatically in this browser's local storage; they are not synced to a server.

## Development

```sh
npm ci
npm run dev
npm run build
npm test
```

## GitHub Pages

The deployment workflow template in `deploy/github-pages.yml` builds and deploys `main` to GitHub Pages. To activate it, copy it to `.github/workflows/deploy.yml` using a GitHub connection with workflow-write permission. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The workflow can also be started manually from the Actions tab. Vite uses a relative base path so it works on project Pages URLs. Changes on this feature branch must be merged into `main` before push-triggered deployment.

## Data and privacy

Use **Export → JSON backup** to transfer a document to another browser or device; use **Import JSON** to restore it. Imports add a new document to the workspace without replacing the current one; backups from the earlier editor are also supported. Local browser data can be cleared by browser settings, so keep backups of important work. PDF output uses your browser's print-to-PDF feature and depends on browser print settings.

## Editor and export notes

The editor supports rich text, links, tables, images, headings, an outline, find and replace, multiple local documents, and configurable page settings. Find and replace is case-sensitive and matches within individual text runs. Images are limited to 2 MB each; browser storage quotas may be smaller than the total size of your documents. Keep JSON backups. PDF uses browser printing; long documents flow over print pages rather than being paginated in the editor. DOCX supports common text formatting, lists, tables, and embedded images, but is not a pixel-identical representation of the editor.
