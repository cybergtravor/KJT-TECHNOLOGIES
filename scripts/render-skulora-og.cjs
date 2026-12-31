// Regenerates public/images/products/skulora/skulora-og.jpg (1200×630) from the official logo.
// Usage: node scripts/render-skulora-og.cjs "$PWD"   (requires Playwright with Chromium)
const { chromium } = require('playwright');
const fs = require('fs');
const repo = process.argv[2] || process.cwd();
const b64 = (p) => fs.readFileSync(`${repo}/public/${p}`).toString('base64');
const html = `<!doctype html><html><head><style>
@font-face{font-family:M;src:url(data:font/woff;base64,${b64('fonts/Manrope-800.woff')})}
@font-face{font-family:M6;src:url(data:font/woff;base64,${b64('fonts/Manrope-600.woff')})}
body{margin:0;width:1200px;height:630px;background:#fff;font-family:M6;position:relative;overflow:hidden}
.band{position:absolute;left:0;right:0;bottom:0;height:150px;background:#142B4A;display:flex;align-items:center;justify-content:space-between;padding:0 80px;color:#cbd5e1;font-size:26px}
.band b{color:#fff;font-family:M}
.glow{position:absolute;right:-160px;top:-200px;width:620px;height:620px;border-radius:50%;background:radial-gradient(circle,rgba(22,184,166,.16),transparent 65%)}
.logo{position:absolute;left:80px;top:96px;width:560px}
h1{position:absolute;left:80px;top:250px;margin:0;font-family:M;font-size:54px;line-height:1.12;color:#142B4A;letter-spacing:-1px;width:900px}
.tag{position:absolute;left:80px;top:395px;font-size:28px;color:#0B7A6F}
.kjt{height:34px;vertical-align:middle;background:#fff;border-radius:6px}
</style></head><body><div class="glow"></div>
<img class="logo" src="data:image/png;base64,${b64('images/products/skulora/skulora-logo-trimmed.png')}">
<h1>Everything Your School Needs, Connected in One Place.</h1>
<div class="tag">School management platform · Administration · Academics · Finance · Parents</div>
<div class="band"><span>A product of <b>KJT TECHNOLOGIES</b></span>
<img style="height:30px;width:auto" src="data:image/png;base64,${b64("images/branding/kjt-logo-on-dark.png")}"></div>
</body></html>`;
(async () => {
  const br = await chromium.launch();
  const p = await br.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(html);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${repo}/public/images/products/skulora/skulora-og.jpg`, type: 'jpeg', quality: 88 });
  await br.close();
})();
