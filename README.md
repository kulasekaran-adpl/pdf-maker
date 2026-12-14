# ADPL Docs

A React document workspace for creating branded, multi-page documents. It runs in the browser; it does not send documents to a server or connect directly to an AI service.

## Development

```sh
npm ci
npm run dev
npm test
npm run build
```

## Documents and templates

The template library includes a ten-page business proposal, ADPL document, ADPL report, client-shareable document, project brief, statement of work, meeting notes, case study, and a blank document. Covers and body pages are independently editable. Use the Pages sidebar and page controls to add, reorder, duplicate, rename, and delete pages. Choose a cover or standard style per page.

Document settings apply across all pages: page size, margins, accent, editable left and right header and footer text, optional page numbers, and a bundled ADPL logo or uploaded logo. New template covers include an editable image of the logo. To add one to an existing cover, use **Insert logo at top of page** in document settings. Select a body image to resize, replace, update its description, or remove it using the toolbar. The cover image is independent of the shared header/footer logo. The rich-text editor supports headings, text styles, alignment, lists, tables, images, links, and more. Find and replace is case-sensitive and operates within individual text runs on the selected page.

## AI handoff

1. Open **AI handoff** and download the ten-page proposal JSON. It contains instructional placeholders, the editable page HTML, a body image, branding settings, template information, supported-format guidance, and a recommended prompt.
2. Upload the JSON to your chosen AI agent, along with project details and the recommended prompt. Follow your organization's data-sharing policies. ADPL Docs does not communicate with the agent.
3. Import the complete JSON returned by the agent. It is added as a new document. Review all pages, formatting, images, facts, and commercial details before exporting or sharing.

The version 3 JSON envelope contains `format`, `version`, `template_information`, `ai_instructions`, and `document`. The document contains an ordered `pages` array; each page has an `id`, `title`, `kind` (`cover` or `standard`) and `content` (supported HTML). The shared `settings` object contains branding and page settings. An empty `settings.logo` uses the bundled ADPL logo; uploaded logos and body images are embedded as data URLs. AI guidance is metadata and is not rendered in the document. JSON backups from earlier versions remain importable.

## Data, privacy, and export limits

Documents are saved in this browser's local storage and are not synced. Clearing browser data removes them. Export JSON backups to keep or transfer copies. Imports add documents rather than replacing existing ones. Images are limited to 2 MB each and JSON imports to 10 MB; browser storage quotas may be smaller.

PDF uses the browser print dialog. Every authored page begins on a new printed page, but content that exceeds a page can flow to an additional sheet; check the print preview. Word export includes cover typography and an editable accent line, page breaks, table widths, links, images, and two-column header/footer alignment. Some decorative cover graphics are approximated in Word. It uses native editable Word elements and the editor fonts (DM Sans and Manrope). Google Docs and Word may substitute fonts or reflow content, so an editable DOCX cannot be guaranteed pixel-identical to the browser. Use PDF for a fixed-layout copy and check the print preview. HTML preserves visual content, while Markdown and plain text have reduced formatting. Review every exported file before sharing.

## GitHub Pages

The deployment workflow template in `deploy/github-pages.yml` builds and deploys `main` to GitHub Pages. To activate it, copy it to `.github/workflows/deploy.yml` using a GitHub connection with workflow-write permission. In repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. Vite uses a relative base path for project Pages URLs.
