// Makes the benchmark images and correct texts from docs/*.html (fictional documents only).
// Needs Node, Playwright and ImageMagick (convert). Run from this folder: node make.js
// Writes data/<name>.txt (correct text), data/<name>.scan.jpg (scanner-like), data/<name>.photo.jpg (phone photo:
// shadow, slight tilt, blur, noise, a little desk around the paper).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
(async () => {
  const names = fs.readdirSync(path.join(__dirname, 'docs')).filter(f => f.endsWith('.html')).map(f => f.replace(/\.html$/, ''));
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1240, height: 1754 } });
  for (const n of names) {
    await p.goto('file://' + path.join(__dirname, 'docs', n + '.html')); await p.waitForTimeout(2500);
    const truth = await p.evaluate(() => [...document.querySelectorAll('.line, tr')].map(el => el.matches('tr') ? [...el.cells].map(c => c.innerText.trim()).join(' ') : el.innerText.replace(/\s+/g, ' ').trim()).join('\n'));
    fs.writeFileSync(path.join(__dirname, 'data', n + '.txt'), truth + '\n');
    const png = path.join(__dirname, 'data', n + '.png');
    await p.screenshot({ path: png, fullPage: true });
    execFileSync('convert', [png, '-colorspace', 'Gray', '-attenuate', '0.15', '+noise', 'Gaussian', '-quality', '85', path.join(__dirname, 'data', n + '.scan.jpg')]);
    const [w, h] = execFileSync('identify', ['-format', '%w %h', png]).toString().split(' ').map(Number);
    execFileSync('convert', [png, '(', '-size', `${h}x${w}`, 'gradient:#f6f1e8-#8a857c', '-rotate', '90', ')', '-compose', 'multiply', '-composite',
      '-background', '#b9ab95', '-rotate', '2.2', '-gravity', 'center', '-extent', `${Math.round(w * 1.06)}x${Math.round(h * 1.04)}`,
      '-resize', '88%', '-blur', '0x1.0', '-attenuate', '0.35', '+noise', 'Gaussian', '-quality', '82', path.join(__dirname, 'data', n + '.photo.jpg')]);
    fs.unlinkSync(png);
    console.log('made', n, truth.length, 'chars');
  }
  await b.close();
})();
