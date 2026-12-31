import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer, type IncomingMessage } from 'node:http';
import path from 'node:path';
import { safePath } from '../composer/formats.ts';
import { loadProject, type ProjectContext } from '../config.ts';
import { projectRelease } from '../profiles.ts';
import { sourceRelease } from '../revision.ts';
import { Fault } from '../result.ts';
import { screenshotBytes } from './screenshot.ts';

// A browser host can have reviewed screenshot bytes but no filesystem API. Never expose a
// write route to the running application or its scripts. A separate loopback origin accepts
// exactly one reviewed batch. No TypeSafe key or network client is needed here.
const lifetimeMs = 10 * 60 * 1000;
const maxBody = 17 * 1024 * 1024;
const page = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Review screenshots · APEXREST</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:36px 5%;max-width:1100px;background:#f6f7f9;color:#15232d;font:16px/1.5 system-ui,sans-serif}
header{color:#10615e;font-weight:650;letter-spacing:.08em;font-size:13px}h1{font-size:clamp(26px,4vw,36px);line-height:1.15;letter-spacing:-.03em}
p{max-width:70ch}label{font-weight:600;display:block;margin-top:20px}input,textarea{display:block;width:100%;margin-top:5px;border:1px solid #b0bec6;background:white;padding:12px;border-radius:6px}
button{color:white;background:#096560;font:inherit;font-weight:650;border:0;border-radius:6px;padding:12px 18px;cursor:pointer}button:disabled{background:#e2e9eb;color:#53626b;cursor:default}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:18px;margin:20px 0}figure{margin:0;padding:10px;border:1px solid #dae1e3;background:white}img{width:100%;display:block}
figcaption{font-size:14px;color:#42505a;padding-top:8px}pre{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8}
</style><main><header>APEXREST / LOCAL PREVIEW</header><h1>Review screenshots</h1>
<p>Include only the UI you intend to review. Exclude private records, user names, credentials and session URLs. Save up to ten cropped PNG or JPEG files locally. Saving here makes no API call.</p>
<label>Choose screenshots<input type="file" accept="image/png,image/jpeg" multiple></label>
<details><summary>Browser host input</summary><label>Screenshot data<textarea rows="2" spellcheck="false" autocomplete="off" placeholder="JSON array of base64 screenshots"></textarea></label></details>
<section></section><button disabled>Save reviewed screenshots locally</button><pre role="status">No images selected.</pre></main>
<script>
const files=document.querySelector('input'), box=document.querySelector('textarea'), gallery=document.querySelector('section'), save=document.querySelector('button'), statusLine=document.querySelector('pre');
let current=[], generation=0;
async function review(read){
 const token=++generation;
 save.disabled=true; current=[]; gallery.replaceChildren();
 try{
  const images=await read();
  if(token!==generation)return;
  if(!Array.isArray(images)||!images.length||images.length>10)throw Error();
  const figures=await Promise.all(images.map(async (data,i)=>{
   if(typeof data!=='string'||data.length>5592408||!/^([/]9j[/]|iVBOR)/.test(data))throw Error();
   const img=new Image(),figure=document.createElement('figure'),caption=document.createElement('figcaption');
   img.src='data:image/'+(data.startsWith('/')?'jpeg':'png')+';base64,'+data;
   await img.decode();
   if(Math.min(img.naturalWidth,img.naturalHeight)<280||Math.max(img.naturalWidth,img.naturalHeight)>1568)throw Error();
   caption.textContent=(i+1)+' / '+img.naturalWidth+' × '+img.naturalHeight;
   figure.append(img,caption);
   return figure;
  }));
  if(token!==generation)return;
  gallery.append(...figures);current=images;save.disabled=false;
  statusLine.textContent='Review '+images.length+' before saving.';
 }catch{if(token===generation)statusLine.textContent='Use 1–10 PNG or JPEG screenshots, 280–1568 pixels per side, up to 4 MiB each.';}
}
files.onchange=()=>{box.value='';review(()=>Promise.all(Array.from(files.files,file=>new Promise((resolve,reject)=>{
 if(file.size>4194304||files.files.length>10)return reject();
 const reader=new FileReader();reader.onerror=reject;reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(file);
}))));};
box.oninput=()=>{files.value='';review(()=>JSON.parse(box.value));};
save.onclick=async()=>{
 save.disabled=true;files.disabled=true;box.disabled=true;
 try{
  const result=await fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(current)});
  if(!result.ok)throw Error();
  const paths=await result.json();statusLine.textContent='Saved locally\\n'+paths.join('\\n');
  box.value='';files.value='';current=[];gallery.replaceChildren();
 }catch{statusLine.textContent='Could not save this set. Check the batch limits and start a fresh review.';}
};
</script></html>`;

export async function captureProject(root: string, sourceDir: string) {
  const ctx = await loadProject(root);
  const api = ctx.config.decisionApi;
  const projectSource = await safePath(ctx.root, ctx.config.application.sourceDir);
  const top = path.relative(ctx.root, projectSource).split(path.sep)[0]?.toLowerCase();
  const compatible = async () => {
    await safePath(projectSource, '.apex/apexlang.json');
    return (await sourceRelease(projectSource)) === '26.2';
  };
  if (
    !api?.enabled ||
    !('provider' in api) ||
    api.provider !== 'typesafe' ||
    !api.allowScreenshots ||
    !top ||
    top === '.apexrest' ||
    projectSource !== sourceDir ||
    (await projectRelease(ctx)) !== '26.2' ||
    !(await compatible())
  )
    throw new Fault(
      'JEV_SCREENSHOT_DISABLED',
      'Use the configured 26.2 application with TypeSafe and allowScreenshots enabled.',
      2,
    );
  return ctx;
}

async function readScreens(req: IncomingMessage) {
  const length = Number(req.headers['content-length']);
  if (
    !Number.isSafeInteger(length) ||
    length < 1 ||
    length > maxBody ||
    req.headers['content-type'] !== 'application/json'
  )
    throw Error();
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > length) throw Error();
    chunks.push(chunk);
  }
  if (size !== length) throw Error();
  const encoded: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!Array.isArray(encoded) || encoded.length < 1 || encoded.length > 10) throw Error();
  let total = 0,
    pixels = 0;
  return encoded.map((data) => {
    if (typeof data !== 'string' || data.length > 5592408) throw Error();
    const raw = Buffer.from(data, 'base64');
    if (raw.toString('base64') !== data) throw Error();
    const image = screenshotBytes(raw, raw[0] === 137 ? 'png' : 'jpg');
    total += image.data.length;
    pixels += image.width * image.height;
    if (total > 12 * 1024 * 1024 || pixels > 8_000_000) throw Error();
    return image;
  });
}

export async function startInbox(ctx: ProjectContext, sourceDir: string) {
  const route = '/review/' + randomUUID();
  let origin = '',
    busy = false,
    closed = false;
  const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
    );
    if (closed || !origin || req.url !== route || req.headers.host !== origin.slice(7)) {
      res.writeHead(404).end();
      return;
    }
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }).end(page);
      return;
    }
    if (req.method !== 'POST' || req.headers.origin !== origin || busy) {
      res.writeHead(403).end();
      return;
    }
    busy = true;
    try {
      const images = await readScreens(req);
      const current = await captureProject(ctx.root, sourceDir);
      if (closed || current.config.projectId !== ctx.config.projectId) throw Error();
      const folder = '.apexrest/preview/screenshots/' + randomUUID();
      await mkdir(await safePath(ctx.root, folder), { recursive: true, mode: 0o700 });
      const paths = [];
      for (const [index, image] of images.entries()) {
        const relative = folder + '/' + (index + 1) + '.' + image.format;
        const file = await safePath(ctx.root, relative);
        if (closed || path.relative(ctx.root, file).split(path.sep).join('/') !== relative) throw Error();
        await writeFile(file, image.data, { flag: 'wx', mode: 0o600 });
        paths.push(relative);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(paths));
      stop();
    } catch {
      busy = false;
      res.writeHead(400).end();
    }
  });
  const stop = () => {
    if (closed) return;
    closed = true;
    clearTimeout(expire);
    server.close();
  };
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  const expire = setTimeout(stop, lifetimeMs);
  expire.unref();
  server.unref();
  const address = server.address();
  if (!address || typeof address === 'string') {
    stop();
    throw new Fault('PREVIEW_UNAVAILABLE', 'Cannot open local review.', 3);
  }
  origin = 'http://127.0.0.1:' + address.port;
  return { stop, url: origin + route, expiresAt: new Date(Date.now() + lifetimeMs).toISOString() };
}
