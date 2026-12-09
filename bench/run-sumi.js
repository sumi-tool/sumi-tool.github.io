// Reads every benchmark image with スミヌリ and prints the character error rate (CER) and the time.
// Usage: node run-sumi.js [app URL] [folder with local copies of pdf.js / jspdf / tesseract.js (optional)]
// The app runs with every blacking-out category turned off, so the copy text is the plain reading.
// PREP='{"mode":"bw","deskew":false}' node run-sumi.js …  compares photo preparation settings.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { cer } = require('./cer.js');
const url = process.argv[2] || 'http://localhost:8765/';
const libs = process.argv[3];
const local = libs && { 'pdf.min.js': 'pdfjs-dist/build/pdf.min.js', 'pdf.worker.min.js': 'pdfjs-dist/build/pdf.worker.min.js', 'jspdf.umd.min.js': 'jspdf/dist/jspdf.umd.min.js', 'tesseract.min.js': 'tesseract.js/dist/tesseract.min.js' };
(async () => {
  const dir = path.join(__dirname, 'data');
  const names = fs.readdirSync(dir).filter(f => f.endsWith('.txt')).map(f => f.replace(/\.txt$/, ''));
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const rows = [];
  for (const kind of ['scan', 'photo']) for (const n of names) {
    const p = await ctx.newPage();
    if (local) await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/, r => { const f = r.request().url().split('/').pop(); return local[f] ? r.fulfill({ path: path.join(libs, local[f]), contentType: 'application/javascript' }) : r.abort(); });
    if (process.env.PREP) await p.addInitScript(v => { window.SUMI_PREP = JSON.parse(v); }, process.env.PREP); // compare preparation settings
    await p.addInitScript(() => { try { localStorage.setItem('sumi-cats2', JSON.stringify({ name: false, birth: false, address: false, phone: false, id: false, family: false, facility: false, medical: false, staff: false })); localStorage.setItem('sumi-coach', '1'); localStorage.setItem('sumi-app', 'redact'); } catch (e) {} });
    await p.goto(url); await p.waitForTimeout(400);
    const t0 = Date.now();
    await p.setInputFiles('#file', path.join(dir, `${n}.${kind}.jpg`));
    await p.waitForFunction(() => document.querySelector('.doc') && !document.querySelector('.doc .busy'), null, { timeout: 600000 });
    const secs = (Date.now() - t0) / 1000;
    await p.click('#copyText'); await p.waitForTimeout(200);
    const text = (await p.textContent('#sheetText')).split('\n').filter(l => !/^■ |^--- \d+ページ ---$/.test(l)).join('\n');
    const r = cer(text, fs.readFileSync(path.join(dir, n + '.txt'), 'utf8'));
    rows.push({ 種類: kind === 'scan' ? 'スキャン' : '写真', 書類: n, 誤り率: +(r.cer * 100).toFixed(1), 誤り文字数: r.errors, 正解の文字数: r.length, 秒: +secs.toFixed(1) });
    if (process.env.SHOW) console.log(`--- ${kind} ${n}\n${text}`);
    await p.close();
  }
  console.table(rows);
  for (const k of ['スキャン', '写真']) {
    const rs = rows.filter(r => r.種類 === k), e = rs.reduce((s, r) => s + r.誤り文字数, 0), l = rs.reduce((s, r) => s + r.正解の文字数, 0);
    console.log(`${k}: 誤り率 ${(e / l * 100).toFixed(1)}%（${e} / ${l} 文字）  平均 ${(rs.reduce((s, r) => s + r.秒, 0) / rs.length).toFixed(1)} 秒`);
  }
  await b.close();
})();
