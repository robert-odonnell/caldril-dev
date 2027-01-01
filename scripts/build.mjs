import {readFile, copyFile} from 'node:fs/promises';
import {zipSync} from 'fflate';
import {start,read,put,render,meta,bundle,config} from './assets.mjs';
import {runtime,commit,version,embedding} from './runtime.mjs';
import {courses,scores,scoreExamples,levelLabel} from '../src/programs.js';
import {grants,grantCommand} from '../src/grants.js';
import {agentRules} from '../src/agent-rules.js';
import {javascript} from '@codemirror/lang-javascript';
import {classHighlighter, highlightCode} from '@lezer/highlight';

const escape = value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// Use the editor's TypeScript parser for the read-only views, including the no-JS guide.
const ts=javascript({typescript:true}).language.parser;
function highlighted(source){
  let html='';
  highlightCode(source,ts.parse(source),classHighlighter,(value,classes)=>{
    const text=escape(value);
    html+=classes ? `<span class="${classes}">${text}</span>` : text;
  },()=>{html+='\n'});
  return html;
}

await start();
const engine=await runtime();
const assets = await bundle(['main.js','lab.js','worker.js','site.css','lab.css','replay.js','replay.css'],{
  ENGINE_BASE:JSON.stringify(engine.base)
});
const levels=await read('src/levels.html');
const labHTML=(await read('src/lab.html')).replace('@levels',()=>levels);
const github='https://github.com/robert-odonnell/caldril-system';
const pages={
  index:['TypeScript playground','Edit TypeScript and run it in your browser. Choose how Caldril checks the code, set permissions and download the compiled program.','/'],
  tutorials:['Guided TypeScript exercises','Try four Caldril exercises. Let a program print, fix a type error, limit a loop and read a value from a promise.','/tutorials'],
  guide:['Developer guide','Run TypeScript in your browser or on Windows and Linux. Compare Caldril compiler levels, set permissions and limit how much work a program can do.','/guide'],
  embedding:['Embed Caldril in .NET, C and C++','Install Caldril from NuGet and run TypeScript in your app. Download a .NET example, build the native samples and choose a store for durable execution.','/embedding'],
  durable:['Durable execution with Caldril','Pause a program for approval and let the worker exit. Run the .NET example, resume in a new process and see how Caldril handles repeated answers.','/durable'],
  hosting:['Capabilities, grants and hosting','Choose Caldril grants for files, console, clock, arguments and child programs. Learn how to use providers, services and natives in your app.','/hosting'],
  knowledge:['Find missing test links with Code Mode MCP','Use TypeScript to find rules that have code but no linked test. Try the example in your browser or run the MCP server on your computer.','/knowledge'],
  embed:['Embedded playground','The interactive Caldril TypeScript playground.','/'],
  explorer:['Execution explorer','See how Caldril compiles and runs a TypeScript program. Follow a value through a promise in a recording of 443 steps.','/explorer'],
  '404':['Page not found','The requested page could not be found.','/']
};
const navbar=active=>`<a class="skip" href="#main">Skip to content</a>
<header class="header">
<nav class="container" aria-label="Primary">
  <a class="brand" href="/" aria-label="Caldril.dev home">@mark<span>Caldril<span class="suffix">.dev</span></span></a>
  <div id="nav-links">${[['index','Playground'],['guide','Guide'],['embedding','SDK'],['hosting','Hosting'],['explorer','Explorer'],['knowledge','Code Mode MCP']].map(([slug,text])=>`<a href="${pages[slug][2]}" ${active==='durable'&&slug==='embedding'?'aria-current="location"':(active==='tutorials'?'index':active)===slug?'aria-current="page"':''}>${text}</a>`).join('')}</div>
  <div class="head-tools">
    <button class="search-button" type="button" title="Search documentation" aria-keyshortcuts="Control+k Meta+k" aria-haspopup="dialog">@i(Search)<span>Search</span> <kbd>Ctrl K</kbd></button>
    <a href="${github}" class="icon-button nav-gh" aria-label="Caldril on GitHub">@i(Github)</a>
    <a href="@com/" class="overview">Caldril.com @i(ArrowUpRight)</a>
    <button class="icon-button mobile-menu" aria-label="Toggle navigation" aria-expanded="false" aria-controls="nav-links">@i(Menu)@i(X)</button>
  </div>
</nav>
</header>
<dialog class="search" aria-label="Find documentation"><div class="search-field">@i(Search)<input type="search" autocomplete="off" placeholder="Search guides, tools and examples" aria-label="Search guides, tools and examples"><button class="icon-button" aria-label="Close search">@i(X)</button></div><div class="results"></div><div class="help">↑ ↓ Navigate <span>↵ Open</span><span>Esc Close</span></div></dialog>`;
const footer=`<footer class="container footer">
  <a class="brand" href="/">@mark <span>Caldril. <span class="motto">Guest code. House rules.</span></span></a>
  <a href="@github/blob/main/LICENSE">MIT license</a>
  <a href="/licenses/compiler.txt">Notices</a>
  <a href="@github/issues">Report an issue</a>
  <a href="@com/">Caldril.com @i(ArrowUpRight)</a>
</footer>`;
function head(key) {
  const [title,desc,path]=pages[key];
  const base='https://caldril.dev';
  const styles=key==='explorer'?['replay']:['tutorials','index','knowledge','embed'].includes(key)?['site','lab']:['site'];
  const canonical=base+path;
  const structured={
    '@context':'https://schema.org',
    '@type': key==='index'?'WebApplication':key==='explorer'?'WebPage':'TechArticle',
    name:title+' · Caldril', headline:title, description:desc, url:canonical, inLanguage:'en',
    image:base+'/share.png',
    isPartOf:{'@type':'WebSite',name:'Caldril developers',url:base+'/'},
    ...(key==='index'?{softwareVersion:version,applicationCategory:'DeveloperApplication',operatingSystem:'Web browser',
      isAccessibleForFree:true, browserRequirements:'JavaScript and WebAssembly',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}}:{})
  };
  return `<!doctype html><html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Caldril</title>
  <meta name="description" content="${desc}">
  <meta name="theme-color" content="#0a1014">
  <link rel="icon" href="/mark.svg">
  <link rel="canonical" href="${base+path}">
  <meta property="og:title" content="${title} · Caldril"><meta property="og:description" content="${desc}">
  <meta property="og:url" content="${base+path}"><meta property="og:type" content="website">
  <meta property="og:image" content="${base}/share.png"><meta name="twitter:card" content="summary_large_image">
  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta property="og:site_name" content="Caldril developers">
  ${['404','embed'].includes(key)?'<meta name="robots" content="noindex">':'<script type="application/ld+json">'+JSON.stringify(structured)+'</script>'}
  <link rel="preload" as="font" href="/assets/geist.woff2" type="font/woff2" crossorigin>
  ${styles.map(s=>`<link rel="stylesheet" href="${assets[s+'.css']}">`).join('\n  ')}
</head>`;
}
const script=key=>`<script type="module" src="${assets[key+'.js']}"></script>`;
const defaultGrants=new Set(['console:write']);
const grantList=grants.map(({id,name,action,rights})=>`
    <div id="${id}" class="grant-row" role="group" aria-labelledby="${id}-name">
      <div><strong id="${id}-name">${name}</strong> <code>${id}</code><span>${action}</span></div>
      <div class="rights">${rights.map(right=>{
        const key=id+':'+right;
        return `<label><input type="checkbox" name="right" value="${key}" aria-label="${key}" ${defaultGrants.has(key)?'checked':''}> ${right}</label>`;
      }).join('')}</div>
    </div>`).join('');
const levelExamples=scoreExamples.map(example=>
  `<a href="/?example=${courses.play.indexOf(example)}"><strong>${example.variant}</strong><span>${levelLabel(example)}</span>@i(ArrowRight)</a>`
).join('');
const hostingExamples={};
for(const file of ['README.md','Shop.rproj','offers.ts','main.ts','message.ts','message.txt','catalog.ts']){
  const source=await read('hosting-examples/'+file);
  hostingExamples['hosting-examples/'+file]=[new TextEncoder().encode(source),{mtime:new Date('2026-01-01T12:00:00Z')}];
}
await put('hosting-examples.zip',zipSync(hostingExamples,{level:9}));

// The standalone site build ships the same sources as the SDK examples.
// Render the code directly from the projects visitors download.
const samples={};
for(const [name,project] of [['catalog','Example.csproj'],['approval','Approval.csproj']]){
  const files={};
  for(const file of [project,'Program.cs','README.md','LICENSE']){
    const content=await read('samples/'+(file==='LICENSE'?'':name+'/')+file);
    if(file===project && !content.includes('>'+version+'</CaldrilVersion>'))throw Error(name+' must target '+version);
    if(file==='Program.cs')samples[name]=content.replaceAll('\r\n','\n');
    files[name+'/'+file]=[new TextEncoder().encode(content),{mtime:new Date('2026-01-01T12:00:00Z')}];
  }
  await put(name+'-example.zip',zipSync(files,{level:9}));
}
const embeddedSource=source=>source.split('const string source = """\n')[1].split('\n    """;')[0].replace(/^    /gm,'');
const bindings=samples.catalog.slice(samples.catalog.indexOf('var result ='),samples.catalog.indexOf('Console.WriteLine')).trim();
const sdk='https://github.com/robert-odonnell/caldril-embedding';

for(const key of ['index','tutorials','guide','embedding','durable','hosting','knowledge','embed','404']) {
  const shell=key!=='embed';
  const lab=['index','tutorials','knowledge','embed'].includes(key);
  const mode=key==='index'?'play':key==='tutorials'?'learn':key;
  const first=courses[mode==='embed'?'play':mode]?.[0];
  const box=lab ? labHTML.replace('@worker',assets['worker.js']).replace('@mode',mode).replace('@size',engine.size)
    .replace('@starter',()=>escape(first.src)).replace('@filename',()=>escape(first.filename))
    .replace('@fixture',()=>key==='knowledge'?highlighted(first.files['kn.ts']):'') : '';
  let body=key==='embed'?'@box':key==='404'?'<main id="main" class="container missing"><h1>Page not found</h1><p>There’s no page at this address.</p><a href="/" class="btn primary">Open the playground @i(ArrowRight)</a></main>':await read('src/'+key+'.html');
  // Expand release placeholders before inserting source code. Service
  // declarations use their own @version annotations.
  body=body.replaceAll('@version',version).replaceAll('@revision',commit)
    .replaceAll('@sdk',sdk).replaceAll('@embedding',embedding);
  if(key==='embedding'||key==='durable'){
    body=body.replace('@guest',()=>highlighted(embeddedSource(key==='embedding'?samples.catalog:samples.approval)))
      .replace('@bindings',()=>escape(bindings));
  }
  if(key==='guide'){
    body=body.replace('@levels',()=>levels).replace('@scores',()=>escape(scores.src))
      .replace('@levelExamples',()=>levelExamples)
      .replace('@exampleIndex',String(courses.play.indexOf(scores)))
      .replace('@agentRules',()=>[4,3,2].map(level=>
        `<pre data-rules="${level}"${level===4?'':' hidden'}>${escape(agentRules(level))}</pre>`
      ).join(''));
  }
  if(key==='hosting'){
    body=body.replace('@grantList',()=>grantList)
      .replace('@grantCommand',grantCommand(defaultGrants))
      .replaceAll('@vm','https://github.com/robert-odonnell/caldril-vm')
      .replace(/@sample\(([\w.-]+)\)/g,(_,file)=>{
        const [source]=hostingExamples['hosting-examples/'+file];
        return highlighted(new TextDecoder().decode(source).trimEnd());
      });
  }
  if(key==='knowledge'){
    for (const file of ['kn.ts','server.mjs']) {
      const source=await read('knowledge-mcp/'+file);
      body=body.replace('@file('+file+')',()=>highlighted(source));
    }
  }
  const html=head(key)+'<body class="'+key+'">'+(shell?navbar(key):'')+body.replace('@box',()=>box)
    +(shell?footer+script('main'):'')+(lab?script('lab'):'')+'</body></html>';
  await put(key+'.html',render(html));
}
await copyFile('dist/index.html','dist/playground.html');
const rec=await read('src/recording.json');
if(rec.toLowerCase().includes('</script') || !JSON.parse(rec).machine?.events?.length)throw Error('Invalid trace');
await put('explorer.html',head('explorer')+'<body><main class="fallback"><a href="/">Caldril.dev</a><h1>Replay a program in Caldril</h1><p>Follow the number 12 from a TypeScript Map to the console. Turn on JavaScript to see how Caldril compiled the example and replay the 443 steps it took to run.</p><a href="/guide#trace">See the source code and key steps</a></main><script type="application/json" id="recording">'+rec+'</script>'+script('replay')+'</body></html>');
const archive={};
for(const file of ['kn.ts','main.ts','count.ts','package.json','package-lock.json','check.mjs','server.mjs']) {
  archive['knowledge-mcp/'+file]=[new Uint8Array(await readFile('knowledge-mcp/'+file)),{mtime:new Date('2026-01-01T12:00:00Z')}];
}
await put('knowledge-mcp.zip',zipSync(archive,{level:9}));
await meta('https://caldril.dev',['/','/tutorials','/guide','/embedding','/durable','/hosting','/knowledge','/explorer']);
await config({app:'dev',extra:[{route:'/engine/*',headers:{'Cache-Control':'public, max-age=31536000, immutable'}}]});
console.log('Built caldril.dev in dist');
