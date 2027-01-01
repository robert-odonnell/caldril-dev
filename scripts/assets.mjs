import {readFile, writeFile, mkdir, copyFile, cp, readdir, rm} from 'node:fs/promises';
import {build} from 'esbuild';
import * as icons from 'lucide';
import {createHash} from 'node:crypto';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
process.chdir(root);
export const read = path => readFile(path, 'utf8');
export const put = (file, text) => writeFile(join('dist', file), text);
export const repo = 'https://github.com/robert-odonnell/caldril-system';
export function origin(value) {
  const url = new URL(value);
  if (url.origin !== value || (url.protocol !== 'https:' && !['127.0.0.1','localhost'].includes(url.hostname))) throw Error('Expected a site origin');
  return url.origin;
}
export const dev = origin(process.env.CALDRIL_DEV_ORIGIN || 'https://caldril.dev');
export const com = origin(process.env.CALDRIL_COM_ORIGIN || 'https://caldril.com');
export const mark = '<img alt="" width="32" height="32" src="/mark.svg">';
export const gh = '<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.23c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.1-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.31-.54-1.52.12-3.17 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6.01 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.65.24 2.86.12 3.17a4.66 4.66 0 0 1 1.24 3.22c0 4.62-2.81 5.63-5.49 5.92.43.37.82 1.1.82 2.22v3.3c0 .32.21.69.83.57A12 12 0 0 0 12 0Z"/></svg>';
export function icon(name) {
  if (name === 'Github') return gh;
  const paths = icons[name];
  if (!Array.isArray(paths)) throw new Error('Unknown icon '+name);
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
    paths.map(([tag,attrs]) => '<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>';
}
export const render = html => html.replaceAll('@dev',dev).replaceAll('@com',com).replaceAll('@github',repo)
  .replaceAll('@mark',mark).replace(/@i\((\w+)\)/g,(_,key) => icon(key));
export const digest = data => createHash('sha256').update(data).digest('hex').slice(0,12);
export async function start() {
  if (process.cwd() !== root || resolve('dist') !== join(root,'dist')) throw new Error('Wrong build path');
  await rm('dist',{recursive:true,force:true});
  await cp('public','dist',{recursive:true});
  await mkdir('dist/assets',{recursive:true});
  await mkdir('dist/licenses',{recursive:true});
  const packages = ['@fontsource-variable/geist','@fontsource-variable/space-grotesk','@fontsource-variable/jetbrains-mono','lucide'];
  for (const name of packages) {
    const base = name.split('/').at(-1);
    if (name.startsWith('@fontsource')) {
      await copyFile('node_modules/'+name+'/files/'+base+'-latin-wght-normal.woff2','dist/assets/'+base+'.woff2');
    }
    await copyFile('node_modules/'+name+'/LICENSE','dist/licenses/'+base+'.txt');
  }
  await copyFile('LICENSE','dist/licenses/site.txt');
  // Preserve notices for client-side libraries bundled into the published site.
  const lock = JSON.parse(await read('package-lock.json'));
  for (const path of Object.keys(lock.packages)) {
    const name = path.replace(/^node_modules\//,'');
    if (!/^(codemirror|@codemirror\/|@lezer\/|style-mod|crelt|w3c-keyname|@marijn\/|fflate)/.test(name)) continue;
    const file = (await readdir(path)).find(f=>/^licen[sc]e(\.txt|\.md)?$/i.test(f));
    if (file) await copyFile(join(path,file),'dist/licenses/'+name.replace(/[^a-z0-9-]/ig,'_')+'.txt');
  }
}
export async function bundle(files, define={}) {
  const {metafile} = await build({entryPoints:files.map(f=>'src/'+f),format:'esm',bundle:true,external:['/assets/*'],platform:'browser',
    splitting:true,entryNames:'[name]-[hash]',chunkNames:'shared-[hash]',assetNames:'[name]-[hash]',outdir:'dist/assets',
    minify:true,legalComments:'inline',target:['es2022'],metafile:true,define});
  return Object.fromEntries(Object.entries(metafile.outputs).filter(([,v])=>v.entryPoint)
    .map(([key,item])=>[item.entryPoint.slice(4),'/'+key.slice(5)]));
}
export async function meta(base, pages) {
  await put('robots.txt','User-agent: *\nAllow: /\nSitemap: '+base+'/sitemap.xml\n');
  await put('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    pages.map(p=>'  <url><loc>'+base+p+'</loc></url>').join('\n')+'\n</urlset>\n');
}
export async function config({app, extra=[]}) {
  const docs = app === 'dev';
  const policy = [
    "default-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
    "script-src 'self'"+(docs ? " 'wasm-unsafe-eval'" : ''),
    "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data:",
    "connect-src 'self'", "worker-src 'self'", "frame-src "+(docs ? "'none'" : dev),
    "frame-ancestors 'none'"
  ].join('; ');
  const headers = {'Content-Security-Policy':policy, 'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()'};
  if (process.env.PREVIEW === 'true') headers['X-Robots-Tag']='noindex';
  const routes = [...extra];
  if (docs) {
    for (const route of ['/embed','/embed.html']) {
      routes.push({route,headers:{'Content-Security-Policy':policy.replace("frame-ancestors 'none'","frame-ancestors 'self' "+com+" https://www.caldril.com"),'X-Robots-Tag':'noindex'}});
    }
  }
  routes.push({route:'/assets/*',headers:{'Cache-Control':'public, max-age=86400, must-revalidate'}});
  await put('staticwebapp.config.json',JSON.stringify({routes,globalHeaders:headers,
    responseOverrides:{404:{rewrite:'/404.html',statusCode:404}},
    mimeTypes:{'.wasm':'application/wasm','.rhil':'application/octet-stream','.declarations':'application/octet-stream',
      '.bin':'application/octet-stream','.woff2':'font/woff2','.webp':'image/webp','.js':'text/javascript'}},null,2)+'\n');
}
