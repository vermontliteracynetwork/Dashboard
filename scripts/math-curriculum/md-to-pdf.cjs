// Render a Markdown doc to PDF (her rule: hand docs over as PDF, not raw markdown).
// Usage: python3 -c "import markdown,sys;print(markdown.markdown(open(sys.argv[1]).read()))" doc.md > doc.html
//        node scripts/math-curriculum/md-to-pdf.cjs doc.html doc.pdf
const fs = require('fs');
const { chromium } = require('playwright');
(async () => {
  const [src, dst] = process.argv.slice(2);
  const body = fs.readFileSync(src, 'utf8');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font: 11pt/1.45 -apple-system, 'Segoe UI', Arial, sans-serif; color: #1f1a3a; margin: 0; }
    h1 { font-size: 20pt; margin: 0 0 4pt; } h2 { font-size: 14pt; margin: 18pt 0 6pt; color: #3b2f8a; border-bottom: 1px solid #ddd; padding-bottom: 3pt; }
    h3 { font-size: 12pt; margin: 14pt 0 4pt; color: #6b6785; text-transform: uppercase; letter-spacing: .04em; }
    p { margin: 4pt 0 8pt; } ul { margin: 2pt 0 8pt; padding-left: 18pt; } li { margin: 2pt 0; }
    a { color: #2a2290; word-break: break-all; }
  </style></head><body>${body}</body></html>`;
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent(html, { waitUntil: 'load' });
  await p.pdf({ path: dst, format: 'Letter', margin: { top: '0.7in', bottom: '0.7in', left: '0.75in', right: '0.75in' }, printBackground: true });
  await b.close();
  console.log('wrote', dst);
})();
