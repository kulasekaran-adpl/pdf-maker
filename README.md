# ADPL Docs

A browser-based document studio built with React and Vite. Create polished documents from templates, edit them inline, customize the page, and export to PDF (through your browser's print dialog), DOCX, HTML, plain text, Markdown, or a portable JSON backup. Documents are saved automatically in this browser's local storage; they are not synced to a server.

## Development

```sh
npm ci
npm run dev
npm run build
```

## GitHub Pages

The deployment workflow template in `deploy/github-pages.yml` builds and deploys `main` to GitHub Pages. To activate it, copy it to `.github/workflows/deploy.yml` using a GitHub connection with workflow-write permission. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The workflow can also be started manually from the Actions tab. Vite uses a relative base path so it works on project Pages URLs. Changes on this feature branch must be merged into `main` before push-triggered deployment.

## Data and privacy

Use **Export → JSON backup** to transfer a document to another browser or device; use **Import JSON** to restore it. Imports replace the current document after confirmation. Local browser data can be cleared by browser settings, so keep backups of important work. PDF output uses your browser's print-to-PDF feature and depends on browser print settings.
