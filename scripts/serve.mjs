import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {join, resolve, sep} from 'node:path';

const port = Number(process.env.PORT || 4174);
const root = resolve('dist');
const rules = JSON.parse(await readFile(join(root, 'staticwebapp.config.json'), 'utf8'));
const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2',
  json: 'application/json', xml: 'application/xml', txt: 'text/plain', zip: 'application/zip',
  wasm: 'application/wasm', bin: 'application/octet-stream'
};
const exists = async path => (await stat(path).catch(() => null))?.isFile();
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const target = resolve(root, '.' + path);
    if ((target !== root && !target.startsWith(root + sep)) || path.includes('\\') ||
        path.includes('..') || path === '/staticwebapp.config.json') throw new Error();
    const choices = path.endsWith('/') ? [join(target,'index.html')] : [target,target+'.html'];
    let found;
    for (const name of choices) if (await exists(name)) { found=name; break; }
    const name = found || join(root,'404.html');
    const data = await readFile(name);
    const headers = {...rules.globalHeaders};
    for (const rule of rules.routes || []) {
      if (rule.route === path || (rule.route.endsWith('/*') && path.startsWith(rule.route.slice(0,-1)))) {
        Object.assign(headers,rule.headers);
      }
    }
    res.writeHead(found ? 200 : 404, {...headers, 'Cache-Control':'no-cache',
      'Content-Type': types[name.split('.').at(-1)] || 'application/octet-stream',
      'Content-Length': data.length});
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(400).end();
  }
}).listen(port,'127.0.0.1',()=>console.log('Caldril ready at http://127.0.0.1:'+port));
