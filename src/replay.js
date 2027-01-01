// The bytecode cursor is (module, function, pc). Execution can visit that
// cursor many times, on different fibers. Never join on pc alone.
function createMachine(trace, elem, move) {
  const vm = trace.machine;
  const $ = id => document.getElementById(id);
  const tabs = ['bytecode','verifier'];
  if (vm.events) tabs.push('execution');
  document.body.classList.add('withMachine');
  const nav = document.querySelector('nav');
  const tabHelp = {bytecode:'Read the instructions Caldril generated',verifier:'See how the virtual machine checked each instruction',execution:'Replay the program one instruction at a time'};
  for (const tab of tabs) {
    const button = elem('button','',tab[0].toUpperCase()+tab.slice(1));
    button.title = tabHelp[tab];
    nav.append(button);
  }
  Array.from(nav.children).slice(-tabs.length).forEach((el,i) => el.id = tabs[i]);
  const steps = trace.steps, code = [], byPc = new Map(), sites = new Map();
  const events = vm.events || [];
  const graph = $('graph');
  const key = (m,f,p) => m + '/' + f + '/' + p;
  for (let i=0;i<steps.length;i++) {
    const s = steps[i];
    const span = key(s.file,s.at.start,s.at.end);
    if (!sites.has(span)) sites.set(span,[]);
    sites.get(span).push(i);
  }
  for (const fn of vm.functions) {
    fn.first = code.length;
    fn.incoming = new Map();
    for (const ins of fn.code) {
      ins.fn = fn;
      ins.i = code.length;
      ins.sites = sites.get(key(ins.file,ins.start,ins.end)) || [];
      ins.step = ins.sites.at(-1);
      ins.hits = [];
      byPc.set(key(fn.module,fn.id,ins.pc),ins);
      code.push(ins);
    }
    fn.code.forEach((ins,i) => {
      const add = at => {
        if (!fn.incoming.has(at)) fn.incoming.set(at,new Set());
        fn.incoming.get(at).add(ins.pc);
      };
      if (ins.target != null) add(ins.target);
      if (i+1 < fn.code.length && !['BR','RET','THROW','RETHROW_HANDLER','END_FINALLY'].includes(ins.op))
        add(fn.code[i+1].pc);
    });
  }
  const fibers = new Map(), totals = new Map();
  const switches = [];
  for (let i=0;i<events.length;i++) {
    const e = events[i];
    e.ins = byPc.get(key(e.module,e.fn,e.pc));
    e.ins?.hits.push(i);
    if (!fibers.has(e.fiber)) fibers.set(e.fiber,[]);
    const stack = fibers.get(e.fiber);
    stack.length = Math.max(0,e.depth-1);
    // Only a contiguous trace can attribute helper code to the caller.
    e.step = e.ins?.step ?? (!vm.filter ? stack.at(-1) : undefined);
    stack.push(e.step);
    if (e.step != null) totals.set(e.step,1+(totals.get(e.step)||0));
    if (i && events[i-1].fiber !== e.fiber) switches.push(i);
  }
  // Read the JSON payload only. Never insert or execute imported HTML.
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.html,.json';
  picker.hidden = true;
  document.body.append(picker);
  let comparison;
  function compare(other) {
    if (!Array.isArray(other?.events)) throw Error('Choose a recording that includes the steps the program ran.');
    if (other.filter !== vm.filter) throw Error('Choose a recording with the same function filter as this one.');
    const lookup = new Map();
    for (const fn of other.functions)
      for (const r of fn.code) lookup.set(key(fn.module,fn.id,r.pc),{...r,fn});
    // First appearances identify fibers even if the scheduler numbers them differently.
    const ordinal = (map,id) => {
      if (!map.has(id)) map.set(id,map.size);
      return map.get(id);
    };
    const left = new Map(), right = new Map();
    const boundary = (map,e,ins) => JSON.stringify([ordinal(map,e.fiber),e.depth,ins?.fn.name,ins?.file,ins?.start,ins?.op,e.result]);
    const count = Math.min(events.length,other.events.length);
    for (let i=0;i<count;i++) {
      const a = events[i], b = other.events[i];
      const peer = lookup.get(key(b.module,b.fn,b.pc));
      if (boundary(left,a,a.ins)!==boundary(right,b,peer))
        return {i,message:'The runs follow different paths here',values:[label(a.ins)+' · '+a.result,label(peer)+' · '+b.result]};
      for (const side of ['before','after']) {
        const x = a[side], y = b[side];
        for (const slot of new Set([...Object.keys(x),...Object.keys(y)]))
          if (x[slot]!==y[slot])
            return {i,message:slot+' differs '+side+' the instruction runs',values:[x[slot]??'—',y[slot]??'—']};
      }
      if (a.gc!==b.gc || a.alloc!==b.alloc)
        return {i,message:'The runs use memory differently here',values:[a,b].map(e=>e.alloc+' allocations · '+e.gc+' collections')};
    }
    if (events.length !== other.events.length)
      return {i:Math.min(count,events.length-1),message:'The first '+count+' steps match. One recording ends here.'};
    if (JSON.stringify(vm.console)!==JSON.stringify(other.console)) return {message:'The programs printed different output.'};
    if (vm.outcome!==other.outcome) return {message:'The runs ended differently',values:[vm.outcome,other.outcome]};
    return {message:'Both recordings match across '+count+' steps.'};
  }
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    try {
      if (file.size > 67108864) throw Error('Choose a file of 64 MiB or less.');
      const source = await file.text();
      const marker = 'id="recording">';
      const at = source.indexOf(marker);
      const payload = at < 0 ? source : source.slice(at+marker.length,source.indexOf('</scr'+'ipt>',at));
      const data = JSON.parse(payload);
      comparison = compare(data.machine ?? data);
    } catch (error) {
      comparison = {message:'Could not compare the recordings. '+error.message};
    }
    picker.value = '';
    if (mode === 'execution') move(comparison.i ?? pos);
  };

  const button = (text,action,cls='link') => {
    const b = elem('button',cls,text);
    b.onclick = action;
    return b;
  };
  const note = text => elem('div','explain',text);
  const label = (ins) => ins ? ins.op + ' ' + (ins.args || '') : 'Instruction missing from this recording';
  let mode, pos = 0, lastEvent = -1, selected, unmatched;
  const list = () => mode === 'execution' ? events : code;
  const length = () => Math.max(1,list().length);
  function select(tab,step,index) {
    const prior = selected;
    mode = tab;
    const exec = mode === 'execution';
    const rows = list();
    if (index == null && prior && (prior.step === step || prior.sites.includes(step) || events[lastEvent]?.step === step)) {
      if (!exec) index = prior.i;
      else if (events[lastEvent]?.ins === prior) index = lastEvent;
      else index = prior.hits[0];
    }
    if (index == null) index = rows.findIndex(r => r.step === step || (r.ins || r).sites?.includes(step));
    unmatched = index < 0;
    pos = Math.min(length()-1,Math.max(0,index));
    const row = rows[pos];
    selected = unmatched ? null : exec ? row?.ins : row;
    if (exec && !unmatched) lastEvent = pos;
    return unmatched ? step : row?.step ?? (events[lastEvent]?.ins === selected ? events[lastEvent]?.step : undefined);
  }
  function toolbar() {
    const bar = elem('div','machineTitle');
    const fn = selected?.fn;
    if (selected && mode !== 'execution' && selected.step == null && events[lastEvent]?.ins === selected && events[lastEvent]?.step != null)
      bar.append(elem('span','ok','Via caller'));
    const select = elem('select','machineSelect');
    select.setAttribute('aria-label','Choose a function in the compiled program');
    for (const f of vm.functions) {
      if (!f.code.length) continue;
      const at = mode === 'execution' ? f.hit : f.first;
      if (at != null) select.add(new Option(f.name + '  ·  f' + f.id,at,false,f===fn));
    }
    if (!fn) select.selectedIndex = -1;
    select.onchange = () => move(Number(select.value));
    bar.append(select);
    if (selected) bar.append(elem('code','','pc '+selected.pc));
    bar.append(elem('span','spacer'));
    const verdict = elem('span',vm.loaded?'ok':'bad',vm.loaded?'Verified':'Rejected');
    bar.append(verdict);
    graph.append(bar);
    if (vm.error) graph.append(note(vm.error));
    if (vm.limited) graph.append(note('The recording contains only part of the bytecode. Some instructions may be missing.'));
  }
  events.forEach((e,i) => { if (e.ins) e.ins.fn.hit ??= i; });

  function windowOfCode(ins) {
    const rows = elem('div','disassembly');
    const start = Math.max(ins.fn.first, pos-6);
    for (let i=start; i<Math.min(ins.fn.first+ins.fn.code.length,pos+10); ++i) {
      const r = code[i];
      const b = button('',()=>move(i),'byteRow');
      if (r === ins) b.classList.add('here');
      b.append(elem('span','pc',r.pc),elem('strong','',r.op),elem('code','',r.args),
        elem('small','',r.hits.length ? r.hits.length+'×' : ''));
      b.title = r.bytes || '';
      rows.append(b);
    }
    graph.append(rows);
  }

  function verify(ins) {
    const f = ins.fn;
    const card = elem('div','machineCard');
    const status = ins.checked ? 'This instruction passed the checks' : 'The recording shows no successful check';
    card.append(elem('strong',ins.checked?'ok':'bad',status),elem('pre','opline',label(ins)));
    if (f.error) card.append(note(f.error));
    if (f.limited) card.append(note('The recording reached its limit for verifier notes. Some notes may be missing.'));
    const rules = ['OPCODE-003(1)'];
    if (ins.checked) rules.push('VM-VER-015(1)');
    if (ins.target != null) rules.push('VM-VER-010(4)');
    if (ins.op === 'MOV' || ins.op === 'LD_LOCAL' || ins.op === 'ST_LOCAL') rules.push('VM-VER-013');
    const checks = ins.checks || [];
    if (checks.some(s => s.includes('miss:'))) rules.push('VM-VER-010(6)');
    card.append(elem('div','rules',rules.join('  ·  ')));
    const types = elem('div','slotTypes');
    const operands = new Set((ins.args || '').match(/\b[rl]\d+\b/g) || []);
    for (const [prefix,items] of [['r',f.regs],['l',f.locals]]) items.forEach((kind,i) => {
      const name = prefix+i;
      types.append(elem('code',operands.has(name)?'used':'',name+' '+kind));
    });
    card.append(elem('h3','','Types of registers and local variables'),types);
    card.append(note('The highlights show which registers (r) and local variables (l) this instruction uses. Their declared types stay the same.'));
    for (const check of checks) card.append(elem('div','predicate',check));
    const incoming = [...(f.incoming.get(ins.pc) || [])];
    card.append(elem('h3','',incoming.length > 1 ? 'Where paths meet' : 'Path through the code'));
    function edge(pc) {
      const peer = byPc.get(key(f.module,f.id,pc));
      return peer ? button('pc '+pc,()=>move(peer.i)) : elem('code','',pc);
    }
    const path = elem('div','path');
    for (const pc of incoming) path.append(edge(pc));
    if (incoming.length) path.append(' → ');
    path.append(elem('code','ok','pc '+ins.pc));
    if (ins.target != null) path.append(' → ',edge(ins.target));
    if (f.handlers.includes(ins.pc)) path.append(' · start of the error handler');
    card.append(path);
    if (f.handlers.length) {
      const handlers = elem('div','path','Handlers ');
      for (const pc of f.handlers) handlers.append(edge(pc));
      card.append(handlers);
    }
    graph.append(card);
  }

  // At most 63 delta pairs separate a cursor from its checkpoint.
  function states(i) {
    let start = i;
    while (start && !events[start].snapshot) --start;
    const before = Object.create(null);
    function apply(obj,changes) {
      for (const [k,v] of Object.entries(changes))
        if (v == null) delete obj[k]; else obj[k]=v;
    }
    for (let j=start;j<=i;j++) {
      apply(before,events[j].before);
      if (j<i) apply(before,events[j].after);
    }
    const after = {...before};
    apply(after,events[i].after);
    return {before,after};
  }
  function advance(ids) { move(ids.find(i=>i>pos) ?? ids[0]); }
  const collections = events.flatMap((e,i) => e.gc ? [i] : []);
  const allocations = events.flatMap((e,i) => e.alloc ? [i] : []);
  const expanded = new Set(['Changes']);
  let tracked;
  function follow(name) {
    const seen = [], changes = [];
    let prior;
    for (let i=0;i<events.length;i++) {
      const e = events[i];
      if (e.snapshot) prior = undefined;
      if (name in e.before) prior = e.before[name];
      if (prior!=null || e.after[name]!=null) seen.push(i);
      if (name in e.after) {
        if (prior!=null && e.after[name]!=null && e.after[name]!==prior) changes.push(i);
        prior = e.after[name];
      }
    }
    tracked = {name,seen,changes};
    move(pos);
  }
  function execution(e) {
    const box = elem('div','machineCard');
    const fiber = elem('div','path');
    fiber.append(elem('strong','ok','Fiber '+e.fiber),elem('span','','Depth '+e.depth+' → '+e.afterDepth),
      elem('span','',e.result),elem('span','spacer'),elem('code','','#'+e.n+' / '+vm.count));
    box.append(fiber,elem('pre','opline',label(e.ins)));
    const tags = elem('div','path');
    if (e.step != null) tags.append(elem('span','',totals.get(e.step)+' instructions '+(e.ins?.step == null ? 'via caller' : 'at this HIL step')));
    if (e.alloc) tags.append(elem('strong','ok','+'+e.alloc+(e.alloc===1?' allocation':' allocations')));
    if (e.gc) tags.append(elem('strong','ok',e.gc+(e.gc===1?' collection':' collections')));
    if (e.freed?.length) tags.append(elem('span','','Collected '+e.freed.map(id=>'@'+id).join(', ')));
    box.append(tags);
    const tools = elem('div','path');
    for (const [ids,title] of [[switches,'Next fiber switch'],[allocations,'Next allocation'],[collections,'Next collection'],[e.ins?.hits,'Next hit']])
      if (ids?.length && (title !== 'Next hit' || ids.length>1)) tools.append(button(title+' ↗',()=>advance(ids)));
    tools.append(button('Compare recordings…',()=>picker.click()));
    box.append(tools);
    if (comparison) {
      const detail = elem('div','path',comparison.message);
      if (comparison.i != null) detail.append(button('Step '+(comparison.i+1),()=>move(comparison.i)));
      if (comparison.values) detail.append(note(comparison.values.join(' → ')));
      detail.append(button('Clear',()=>{ comparison=null; move(pos); }));
      box.append(detail);
    }
    if (tracked) {
      const {name,seen,changes} = tracked;
      const line = elem('div','path',name+' · '+seen.length+' observations');
      if (seen.length) line.append(button('First',()=>move(seen[0])),button('Last',()=>move(seen.at(-1))));
      if (changes.length) line.append(button('Next recorded change',()=>advance(changes)));
      line.append(button('Unpin',()=>{tracked=null; move(pos);}));
      box.append(line);
    }
    graph.append(box);
    const {before,after} = states(pos);
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    if (vm.gcEvery) box.append(note('The virtual machine requests garbage collection every '+vm.gcEvery+' allocations.'));
    const transfer = e.depth !== e.afterDepth;
    function table(title,names,open) {
      const section = elem('details','changes');
      const heading = elem('summary','',title+' · '+names.length);
      section.append(heading);
      section.open = open || expanded.has(title);
      heading.onclick = () => { if (section.open) expanded.delete(title); else expanded.add(title); };
      const list = elem('div','stateTable');
      for (const name of names) {
        const a = before[name], b = after[name];
        const key = name.startsWith('@') ? button(name,()=>follow(name),'objectLink') : elem('b','',name);
        if (name.startsWith('@')) key.title = 'Follow this object through the recording';
        list.append(key,elem('code',a!==b?'old':'',a??'—'),elem('code',a!==b?'new':'',b??'—'));
      }
      if (names.length) section.append(list);
      else section.append(note('No values changed in this group.'));
      graph.append(section);
    }
    const heading = elem('div','stateTable header');
    heading.append(elem('span','','Slot'),elem('span','','Before'),elem('span','','After'));
    graph.append(heading);
    if (transfer) graph.append(note('The program entered or left a function. The same register name now belongs to a different call.'));
    table('Changes',keys.filter(k=>before[k]!==after[k]),true);
    table('Registers',keys.filter(k=>k.startsWith('r')));
    table('Locals',keys.filter(k=>k.startsWith('l')));
    table('Frames',keys.filter(k=>k.startsWith('frame') || k==='awaited by'));
    table('Heap references',keys.filter(k=>k.startsWith('@')));
    const log = elem('div','machineCard');
    log.append(elem('div','legend','Console output · '+vm.console.length+(vm.console.length===1?' message':' messages')));
    for (const line of vm.console.slice(-24)) {
      const idx = events.findIndex(x => x.n >= line.n);
      const row = elem('div','path');
      if (idx >= 0) row.append(button('#'+line.n,()=>move(idx)));
      row.append(elem('code',line.n<=e.n?'ok':'',line.text));
      log.append(row);
    }
    log.append(note('Final result · '+vm.outcome + (vm.filter?' · Filter '+vm.filter:'')));
    graph.append(log,note('Object IDs apply only to this run. Each preview shows up to 16 references across two levels and up to eight fields per object.'+
      (vm.clipped?'  Some values are missing from the preview.':'')));
  }
  function show() {
    toolbar();
    if (!list().length) {
      graph.append(note(vm.outcome || 'This recording has no instructions to display.'));
      return;
    }
    if (unmatched) {
      graph.append(note('No instruction in this view matches the selected line. Choose another line or start at the first instruction.'),button('First instruction',()=>move(0)));
      return;
    }
    if (mode === 'execution') return execution(events[pos]);
    if (mode === 'verifier') verify(selected);
    else {
      const card = elem('div','machineCard');
      card.append(elem('pre','opline',label(selected)),elem('code','rules', selected.bytes),
        note(selected.fn.args+' arguments · '+selected.fn.regs.length+' registers · '+selected.fn.locals.length+' locals'));
      if (selected.target != null) {
        const next = byPc.get(key(selected.fn.module,selected.fn.id,selected.target));
        if (next) card.append(button('Go to instruction at pc '+selected.target,()=>move(next.i)));
      }
      graph.append(card);
    }
    windowOfCode(selected);
  }
  return {tabs,select,show,length,position:()=>pos,
    first:tab => tab==='execution' ? events.findIndex(e=>e.step!=null) : code.findIndex(i=>i.step!=null),
    next:()=>{ const i=list().findIndex((r,j)=>j>pos && r.step!=null && r.step!==list()[pos]?.step); move(Math.max(i,0)); },
    label:i => label(mode==='execution'?events[i]?.ins:code[i]),
    tick:i => mode==='execution' ? (events[i]?.gc?'warning':events[i]?.alloc?'flow':events[i]?.step!=null?'value':'call') :
      code[i]?.target!=null ? 'flow' : code[i]?.step!=null?'value':'call'
  };
}
(() => {
'use strict';
const trace = JSON.parse(document.getElementById('recording').textContent);
const steps = trace.steps, n = steps.length;
const functions = new Map(trace.functions.map(f => [f.id, f]));
const files = new Map(trace.files.map(f => [f.path, f]));
const $ = id => document.getElementById(id);
const icon = (path, size = 18) => '<svg width="' + size + '" height="' + size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + path + '"/></svg>';
const play = icon('M7 4 20 12 7 20Z', 21), pause = icon('M8 5v14M16 5v14', 21);
const chevron = icon('m6 9 6 6 6-6', 15);
document.body.innerHTML = `
<header>
  <a class="logo" href="/" aria-label="Return to playground" title="Back to playground">${icon('M2 7 12 2 22 7 12 12Z M2 12l10 5 10-5 M2 17l10 5 10-5', 27)}</a>
  <strong>Caldril</strong><b class="divider">/</b><h1>Explorer</h1>
  <nav class="modes" aria-label="Explore the recording"><button id="hil" title="View the compiler’s high-level intermediate language (HIL)">HIL</button><button id="types" title="See how the compiler compares types">Types</button><button id="storage" title="See how Caldril stores each value">Storage</button><button id="checks" title="See which checks the program makes as it runs">Checks</button><button id="diff" title="Compare storage decisions across compiler passes">Changes</button></nav>
  <div class="spacer"></div>
  <label class="select" title="Choose a function to see its first step">
    <span class="fx">ƒ</span><select aria-label="Jump to function" id="scope"></select>${chevron}
  </label>
  <button id="help" title="Explorer help and keyboard shortcuts" aria-label="Explorer help and keyboard shortcuts">${icon('M2 5h20v14H2z M6 9h.1M10 9h.1M14 9h.1M18 9h.1 M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8', 21)}</button>
</header>
<main>
  <section id="source">
    <div class="bar">
      <label class="file"><span id="lang">TS</span><select id="files" aria-label="Jump to file"></select>${chevron}</label>
      <span class="spacer"></span><span id="position"></span>
    </div>
    <div id="code" tabindex="0" aria-label="Source code"></div>
  </section>
  <section id="build">
    <div class="bar"><h2>${icon('M6 3h12v6H6zM12 9v4M5 17v-4h14v4 M2 17h6v4H2zM16 17h6v4h-6z')}HIL operations</h2>
      <span class="spacer"></span>
      <div class="modes"><button id="structure" title="Group operations by the part of the program they belong to">Structure</button><button id="order" title="Show operations in the order the compiler created them">Order</button></div>
      <button id="follow" aria-pressed="true" title="Keep the active operation in view">${icon('M2 12h5m10 0h5M12 2v5m0 10v5M12 4a8 8 0 1 0 .001 0M12 11v2',16)}Follow</button>
    </div>
    <div class="bar" hidden id="analysisBar"><h2 id="topic"></h2><span class="spacer"></span><select id="passes" aria-label="Choose which two compiler passes to compare" hidden></select><button id="advance"></button></div>
    <div id="viewport" tabindex="0" aria-label="Operations at the selected step"><div id="graph"></div></div>
  </section>
  <section id="inspect" aria-label="Selected operation">
    <div class="meta"><h2 id="kind"></h2><span id="form"></span></div>
    <pre id="instruction" tabindex="0"></pre>
    <div id="details"></div>
  </section>
</main>
<footer>
  <div class="buttons">
    <button id="start" title="First step (Home)" aria-label="First step">${icon('M5 5v14M19 5 9 12l10 7z')}</button>
    <button id="prev" title="Previous step (←)" aria-label="Previous step">${icon('m15 5-7 7 7 7',21)}</button>
    <button id="play" aria-label="Play" title="Play or pause (Space)">${play}</button>
    <button id="next" title="Next step (→)" aria-label="Next step">${icon('m9 5 7 7-7 7',21)}</button>
    <button id="end" title="Last step (End)" aria-label="Last step">${icon('M19 5v14M5 5l10 7-10 7z')}</button>
  </div>
  <label class="select speed"><select id="rate" aria-label="Playback speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>${chevron}</label>
  <div id="rail"><canvas id="ticks"></canvas><input id="seek" aria-label="Go to a step in the recording" type="range" min="0" max="${n-1}" step="1"><output id="preview" hidden></output></div>
  <label id="counter">Step <input id="number" type="number" aria-label="Go to step" min="1" max="${n}"><span>/ ${n}</span></label>
</footer>
<dialog id="guide" aria-labelledby="guide-title"><button id="close" aria-label="Close">${icon('M6 6l12 12M6 18 18 6')}</button>
  <h3 id="guide-title">How to explore this recording</h3>
  <p>To see the program print <b>12</b>, choose <b>Execution</b>. Enter <b>409</b> in the Step box. To watch from the beginning, select <b>First step</b>, then <b>Play</b>.</p>
  <p>Select a line of code to see the operation Caldril created for it. Select the same line again to see the next operation for that line.</p>
  <dl><dt>Play or pause</dt><dd>Space</dd><dt>Step back or forward</dt><dd>← &nbsp; →</dd><dt>First or last step</dt><dd>Home &nbsp; End</dd></dl>
  <p>The compiler translates TypeScript into a high-level intermediate language (<b>HIL</b>). Choose <b>Order</b> to see the operations in the order the compiler created them. Choose <b>Structure</b> to see how they fit together.</p>
  <p><b>Types</b> shows which types the compiler compared. <b>Storage</b> shows how it stores each value. The compiler can try more than once to choose a storage layout. Each attempt is a pass. Choose <b>Changes</b> to compare two passes.</p>
  <p><b>Checks</b> lists the checks the compiler added or skipped. <b>Bytecode</b> lists the instructions. <b>Verifier</b> shows how the virtual machine checked them before the program ran.</p>
  <p class="note">This recording uses the original program. You can <a href="/?example=4">edit and run a copy in the playground</a> without changing the recording.</p>
</dialog>`;
document.title = trace.name + ' · Caldril Explorer';
function element(tag, cls, str) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (str != null) el.textContent = str;
  return el;
}
const groups = new Map();
// Library names get a heading of their own in both lists.
function option(select, library, text, value) {
  let to = $(select);
  if (library) {
    const key = select + ' ' + library;
    if (!groups.has(key)) {
      const group = element('optgroup');
      group.label = 'Library · ' + library;
      to.append(group);
      groups.set(key, group);
    }
    to = groups.get(key);
  }
  to.append(new Option(text, value));
}
const firstScope = new Map(), firstFile = new Map();
const lines = new Map(), consumers = new Map(), children = new Map();
function append(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}
function color(kind) {
  if (/^(If|Give|Return|ForEach|Loop|Break|Continue|Try|Throw|Switch|Label|Choose|Yield)$/.test(kind)) return 'flow';
  if (/^(Declare|Store|Write|WriteAt|WriteAccessor|Delete)$/.test(kind)) return 'binding';
  if (/^(Call|New|Function|Class|Await|CallSuper|Isolate)$/.test(kind)) return 'call';
  if (kind === 'Unsupported') return 'warning';
  return 'value';
}
steps.forEach((s, i) => {
  const f = functions.get(s.function);
  s.file = s.at.file || f.file;
  s.color = color(s.kind);
  s.role = s.parent == null ? null : steps[s.parent].regions[s.region];
  if (!firstScope.has(f.id)) {
    firstScope.set(f.id, i);
    option('scope', f.library, f.kind === 'Module' ? f.file + ' · module' : f.name, f.id);
  }
  if (!firstFile.has(s.file)) {
    firstFile.set(s.file, i);
    option('files', f.library, s.file, s.file);
    lines.set(s.file, new Map());
  }
  append(lines.get(s.file), s.at.line, i);
  for (const input of s.inputs) append(consumers, input, i);
  if (s.parent != null) append(children, s.parent, i);
});
const width = String(n).length;
const label = i => String(i + 1).padStart(Math.max(2, width), '0');
$('number').style.width = (width + 1.4) + 'ch';
let current = -1, timer, currentFile, selected = [], following = true, previewing = true;
const token = /\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:function|class|if|else|const|let|new|return|throw|break|continue|of|in|for|while|switch|case|import|from|export|type|interface|async|await|yield|this|true|false|null|undefined)\b|\b(?:number|string|boolean|void|unknown)\b|\b\d+(?:\.\d+)?\b|\b[\w$]+(?=\s*\()|%\d+/g;
function syntax(node, text) {
  let offset = 0;
  for (const m of text.matchAll(token)) {
    const v = m[0];
    const cls = v.startsWith('//') ? 'comment' : /^['"]/.test(v) ? 'string' :
      /^[0-9]/.test(v) ? 'num' : v[0] === '%' ? 'temp' : /^(string|number|boolean|void|unknown)$/.test(v) ? 'type' :
      /^\s*\(/.test(text.slice(m.index + v.length, m.index + v.length + 5)) && !/^(if|for|while|switch|return)$/.test(v) ? 'fn' : 'kw';
    node.append(text.slice(offset, m.index), element('span', cls, v));
    offset = m.index + v.length;
  }
  node.append(text.slice(offset));
}
function lineText(el, from, to) {
  el.replaceChildren();
  if (to > from) {
    syntax(el, el.text.slice(0, from));
    el.append(element('mark', '', el.text.slice(from, to)));
    syntax(el, el.text.slice(to));
  } else syntax(el, el.text);
}
function showPosition(at) {
  $('position').textContent = at.line ? 'Ln ' + at.line + '   Col ' + at.column : 'Generated';
}
function showSource(s) {
  const code = $('code'), a = s.at;
  if (currentFile !== s.file) {
    currentFile = s.file;
    $('files').value = s.file;
    $('lang').textContent = /\.[cm]?jsx?$/i.test(s.file) ? 'JS' : 'TS';
    code.replaceChildren();
    code.scrollTop = code.scrollLeft = 0;
    selected = [];
    let start = 0;
    const file = files.get(s.file), src = file?.text ?? '';
    if (file?.library && file.text == null) {
      const why = element('p', 'explain missing', file.library + ' comes from an object file that contains no source code. To include the code, make a new recording with ');
      why.append(element('code', '', '--reference ' + file.library + '.rproj'), '.');
      code.append(why);
      return showPosition(a);
    }
    for (const line of src.split(/\r\n|[\r\n\u2028\u2029]/)) {
      const row = element('div', 'line');
      const num = code.childElementCount + 1;
      row.append(element('span', 'ln', num));
      const content = element('span', 'content');
      content.start = start;
      content.text = line;
      lineText(content);
      row.append(content);
      const ids = lines.get(s.file).get(num);
      if (ids) {
        row.classList.add('mapped');
        row.title = ids.length + (ids.length === 1 ? ' operation' : ' operations · select again for the next one');
        row.onclick = () => jump(ids[(ids.indexOf(current) + 1) % ids.length]);
      }
      code.append(row);
      start += line.length;
      start += src.startsWith('\r\n', start) ? 2 : 1;
    }
  }
  for (const row of selected) { row.classList.remove('active'); lineText(row.lastChild); }
  selected = [];
  showPosition(a);
  if (files.get(s.file)?.text == null) return;
  const row = code.children[a.line - 1];
  if (!row) return;
  for (let r = row; r && (r === row || r.lastChild.start < a.end); r = r.nextElementSibling) {
    r.classList.add('active');
    const el = r.lastChild;
    lineText(el, Math.max(0, a.start - el.start), Math.min(el.text.length, a.end - el.start));
    selected.push(r);
  }
  if (following) {
    const y = row.offsetTop - code.scrollTop;
    if (y < 8 || y > code.clientHeight - 36) code.scrollTop = row.offsetTop - code.clientHeight * .25;
    const mark = row.querySelector('mark');
    if (mark && (mark.offsetLeft < code.scrollLeft + 44 || mark.offsetLeft > code.scrollLeft + code.clientWidth - 60))
      code.scrollLeft = Math.max(0, mark.offsetLeft - 90);
  }
}
function link(i, text) {
  const btn = element('button', 'link', text);
  btn.title = 'Go to step ' + (i + 1);
  btn.onclick = () => jump(i);
  return btn;
}
function inspect(s) {
  $('kind').className = s.color;
  $('kind').textContent = s.kind;
  $('form').textContent = s.at.form || functions.get(s.function).kind;
  $('instruction').replaceChildren();
  syntax($('instruction'), s.instruction);
  const details = $('details');
  details.replaceChildren();
  function group(title, children) {
    const group = element('div', 'group');
    group.append(element('span', '', title), ...children);
    details.append(group);
  }
  if (s.type) group('Result', [element('code', 'type', s.type)]);
  if (s.inputs.length) group('Inputs', s.inputs.map(i => link(i, steps[i].result)));
  if (s.parent != null) group('Inside', [link(s.parent, steps[s.parent].kind + ' · ' + s.role)]);
  if (children.has(current)) {
    const starts = new Map();
    for (const child of children.get(current))
      if (!starts.has(steps[child].region)) starts.set(steps[child].region, child);
    group('Regions', Array.from(starts, ([r, i]) => link(i, s.regions[r])));
  }
  const uses = consumers.get(current);
  if (uses) group('Used by', uses.map(i => link(i, '#' + label(i))));
  const fn = functions.get(s.function), row = trace.analysis.rows[current];
  const count = kind => row.runtime.filter(c => c.kind === kind).length;
  const summary = [[count('Checked'), 'checked'], [count('Skipped'), 'skipped']].filter(c => c[0]).map(c => c.join(' ')).join(' · ');
  if (summary) {
    const btn = element('button', 'link', summary);
    btn.onclick = () => { view = 'checks'; jump(current); };
    group('Run time', [btn]);
  }
  if (fn.library) group('Library', [element('code', '', fn.library)]);
  if (fn.by != null) group('First asked for by', [link(fn.by, functions.get(steps[fn.by].function).name + ' #' + label(fn.by))]);
  if (!details.childElementCount) group('Scope', [element('code', '', functions.get(s.function).name)]);
}
const viewport = $('viewport'), graph = $('graph');
const spineIcon = icon('M5 4h14M5 12h14M5 20h14', 13);
// Emit builds the inside of a region first. Give its eventual parent a
// placeholder until that step arrives. Use region indices because roles
// can repeat, for example in a switch.
function showStructure(s, adjacent) {
  const scope = functions.get(s.function);
  const start = firstScope.get(s.function);
  const first = Math.max(start, current - 99);
  const title = element('div', 'scopeTitle', scope.kind === 'Module' ? scope.file : scope.name);
  title.append(element('span', '', scope.kind));
  graph.append(title);
  if (first > start) graph.append(link(first - 1, '↑ Earlier steps'));
  const cells = new Map();
  function cell(i) {
    if (cells.has(i)) return cells.get(i);
    const op = steps[i];
    const root = op.parent == null ? graph : cell(op.parent).blocks[op.region];
    const part = element('div', 'part');
    root.append(part);
    const pending = i > current;
    const node = element(pending ? 'div' : 'button', 'node ' + op.color);
    part.append(node);
    if (pending) {
      node.classList.add('pending');
      node.textContent = 'Building ' + op.kind + ' regions…';
    } else {
      node.classList.toggle('active', i === current);
      node.classList.toggle('enter', i === current && adjacent);
      node.classList.toggle('producer', s.inputs.includes(i));
      node.title = op.instruction;
      node.onclick = () => jump(i);
      const code = element('code');
      syntax(code, op.instruction.split('  ; ')[0].slice(0, 280));
      node.append(element('span', 'id', label(i)), element('span', 'tag', op.kind), code);
    }
    const blocks = [];
    if (op.regions.length) {
      const regions = element('div', 'regions');
      regions.classList.toggle('fork', op.kind === 'If' && op.regions.length === 2);
      part.append(regions);
      for (const role of op.regions) {
        const block = element('div', 'block');
        block.append(element('div', 'branch', role));
        regions.append(block);
        blocks.push(block);
      }
    }
    const value = { node, blocks };
    cells.set(i, value);
    return value;
  }
  for (let i = first; i <= current; i++)
    if (steps[i].function === s.function) cell(i);
  if (current === n-1) graph.append(element('div', 'tail', '✓  Build complete'));
  if (following) {
    const here = cells.get(current).node;
    const top = here.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    // When the final If is inserted above its branches keep both arms in sight.
    viewport.scrollTop = top + viewport.scrollTop - viewport.clientHeight * (s.regions.length ? .23 : .77);
  }
}
const analysis = trace.analysis;
function tested(row) { return row.runtime.some(c => c.kind !== 'Cast'); }
const machine = trace.machine && createMachine(trace,element,move);
const views = ['hil', 'types', 'storage', 'checks', 'diff', ...(machine?.tabs || [])];
const inMachine = () => machine?.tabs.includes(view);
const position = () => inMachine() ? machine.position() : current;
const extent = () => inMachine() ? machine.length() : n;
function move(index,auto=false) {
  if (!auto) { previewing=false; playing(false); }
  index = Math.max(0,Math.min(extent()-1,index));
  if (inMachine()) draw(current,index); else draw(index);
}
let view = views.find(v => location.hash === '#' + v) || 'hil';
const matches = {
  types: analysis.rows.flatMap((r,i) => r.checks.length ? [i] : []),
  storage: analysis.rows.flatMap((r,i) => r.slots.length ? [i] : []),
  checks: analysis.rows.flatMap((r,i) => tested(r) ? [i] : [])
};
for (const key of views) $(key).onclick = () => {
  playing(false);
  view = key;
  history.replaceState(null, '', '#' + key);
  draw(current);
};
$('advance').onclick = () => {
  if (inMachine()) return machine.next();
  const ids = matches[view];
  jump(ids.find(i => i > current) ?? ids[0]);
};

// A type index is local to a pass. Walk pairs of descriptors so that
// renumbering doesn't look like a layout change, including on cycles.
const comparisons = new Map();
function sameLayout(a,b) {
  if (a === b) return true;
  const key = a + ':' + b;
  if (comparisons.has(key)) return comparisons.get(key);
  const seen = new Set(), pending = [[a,b]];
  while (pending.length) {
    const [left,right] = pending.pop();
    const pair = left + ':' + right;
    if (seen.has(pair)) continue;
    seen.add(pair);
    const x = analysis.nodes[left], y = analysis.nodes[right];
    if (x.kind !== y.kind || x.label !== y.label || x.edges.length !== y.edges.length ||
        x.edges.some((e,i) => e.label !== y.edges[i].label)) {
      comparisons.set(key,false);
      return false;
    }
    x.edges.forEach((edge,i) => pending.push([edge.to,y.edges[i].to]));
  }
  for (const pair of seen) comparisons.set(pair,true);
  return true;
}
function slotsAt(pass,i) {
  return analysis.history[pass].prior?.[i] ?? analysis.rows[i].slots;
}
function compareSlots(i) {
  const before = slotsAt(transition,i), after = slotsAt(transition+1,i).slice();
  const pairs = [];
  for (const a of before) {
    const match = b => a.name === b.name && (a.location === 'Assigned flag') === (b.location === 'Assigned flag');
    const same = b => match(b) && a.location === b.location && a.index === b.index && sameLayout(a.node,b.node);
    const exact = after.findIndex(same);
    const at = exact >= 0 ? exact : after.findIndex(match);
    const b = at < 0 ? null : after.splice(at,1)[0];
    pairs.push({a,b,changed:!!b && exact < 0});
  }
  for (const b of after) pairs.push({a:null,b,changed:false});
  return pairs;
}

const attempts = analysis.history;
let transition = 0, diffSteps = new Set();
const selector = $('passes');
function selectTransition(index) {
  transition = index;
  matches.diff = attempts.length ? analysis.rows.flatMap((_,i) =>
    compareSlots(i).some(pair => pair.changed) ? [i] : []) : [];
  diffSteps = new Set(matches.diff);
}
for (let i=1; i<attempts.length; ++i)
  selector.add(new Option('Pass ' + i + ' → ' + (i+1),i-1));
selectTransition(0);
selector.onchange = () => {
  selectTransition(Number(selector.value));
  jump(matches.diff[0] ?? current);
};

function showDiff() {
  if (!attempts.length) {
    graph.append(element('p','explain',analysis.status || 'The compiler chose how to store each value in one pass. There is no second pass to compare.'));
    return;
  }
  const left = attempts[transition], right = attempts[transition+1];
  const info = element('div','retry');
  info.append(element('div','legend','Pass ' + (transition+1) + ' → ' + (transition+2) + '  ·  ' +
    diffSteps.size + (diffSteps.size === 1 ? ' changed step' : ' changed steps')));
  info.append(element('strong','',left.changes.join(' · ')));
  const reasons = {
    'Table keys':'Each view of this table must store keys in a compatible way.',
    'Table values':'All views of this table need a common type for its values.',
    'List elements':'Different names refer to the same list. The compiler needs one way to store its elements.',
    'Callback signatures':'The program calls the same function with different signatures. The compiler needs compatible storage for its inputs and result.'
  };
  info.append(element('p','explain',left.changes.map(c => reasons[c]).join(' ')));
  function links(title,ids) {
    if (!ids.length) return;
    const strip = element('div','steps');
    strip.append(element('span','',title));
    const start = Math.max(0,Math.min(ids.length - 12,ids.indexOf(current)-5));
    if (start) strip.append(link(ids[start-1],'…'));
    for (const i of ids.slice(start,start+12)) {
      const btn = link(i, '#' + (i+1));
      btn.title = steps[i].file + ':' + steps[i].at.line + ' · ' + steps[i].instruction;
      if (i === current) btn.setAttribute('aria-current','step');
      strip.append(btn);
    }
    if (ids.length > start+12) strip.append(link(ids[start+12],'…'));
    info.append(strip);
  }
  links('Conflicts',left.conflicts);
  links('Changes',matches.diff);
  graph.append(info);
  if (!left.complete || !right.complete)
    graph.append(element('p','explain','One pass stopped early. The comparison counts changes only for storage slots that appear in both passes.'));
  const pairs = compareSlots(current);
  if (!pairs.length || pairs.every(p => p.a && p.b && !p.changed))
    graph.append(element('p','explain',pairs.length ? 'Both passes chose the same storage here.' : 'The recording shows no storage slots at this step.'));
  function side(slot,peer,pass,cls) {
    const state = analysis.selected === pass+1 ? 'Accepted' : attempts[pass].complete ? 'Superseded' : 'Partial';
    const card = panel('Pass ' + (pass+1) + ' · ' + state,cls);
    if (!slot) {
      card.append(element('div','explain','Not recorded in this pass'));
      return card;
    }
    const loc = slot.location + (slot.index == null ? '' : ' #' + slot.index);
    const title = element('div','varName');
    title.append(element('strong','',slot.name),element('code',
      peer && (peer.location !== slot.location || peer.index !== slot.index) ? 'changed' : '',loc));
    card.append(title,branch(slot.node,'',0,[],peer?.node));
    return card;
  }
  for (const {a,b,changed} of pairs.sort((x,y) => Number(y.changed)-Number(x.changed))) {
    const pair = element('div','pair delta' + (changed ? ' different' : ''));
    pair.append(side(a,b,transition,'before'),side(b,a,transition+1,'after'));
    graph.append(pair);
  }
  if (graph.querySelector('.changed .carrier'))
    graph.append(element('p','explain','A union can store a reference or a single value wrapped in an object. A question mark after the type means the slot can also hold null.'));
}

function branch(id, name, depth = 0, ancestors = [], peerId) {
  const peer = analysis.nodes[peerId];
  const different = peer && !sameLayout(id,peerId);
  const node = analysis.nodes[id];
  const cycle = ancestors.includes(id);
  const nested = node.edges.length && !cycle;
  const box = element(nested ? 'details' : 'div', 'twig');
  const head = element(nested ? 'summary' : 'div', 'twigHead');
  if (different && (node.kind !== peer.kind || node.label !== peer.label || node.edges.length !== peer.edges.length))
    head.classList.add('changed');
  if (name) head.append(element('span', 'edgeName', name));
  head.append(element('b', node.kind === 'Object' ? 'carrier' : '', node.label));
  if (cycle || (node.kind && node.label !== node.kind))
    head.append(element('small', '', cycle ? '↩ recursive' : node.kind));
  box.append(head);
  if (nested) {
    const expand = () => {
      if (!box.open || box.childElementCount > 1) return;
      const list = element('div', 'twigs');
      for (const edge of node.edges) {
        const other = peer?.edges.find(e => e.label === edge.label);
        const child = branch(edge.to, edge.label, depth + 1, [...ancestors,id],other?.to);
        if (peer && !other) child.firstChild.classList.add('changed');
        list.append(child);
      }
      box.append(list);
    };
    box.ontoggle = expand;
    box.open = !depth || (peer ? different && depth < 5 && ancestors.every(i => analysis.nodes[i].edges.length <= 8) : depth === 1 && node.edges.length <= 4 && analysis.nodes[ancestors[0]].edges.length <= 6);
    expand();
  }
  return box;
}

function panel(title, cls) {
  const card = element('article', 'diagram ' + cls);
  card.append(element('div', 'caption', title));
  return card;
}
function comparison(check) {
  const at = check.at;
  const expression = files.get(at.file)?.text.slice(at.start, at.end);
  if (expression) graph.append(element('div', 'subject', expression));
  const pair = element('div', 'pair');
  for (const side of ['source','target']) {
    const card = panel(side === 'source' ? 'Source' : 'Destination', side);
    card.append(branch(check[side]));
    pair.append(card);
  }
  const answer = element('div', 'answer');
  answer.append(element('strong', check.status, check.status),
    element('span', '', check.ownership + ' ownership'), element('code', '', check.rule));
  if (check.test) answer.append(element('span', '', 'Test · ' + check.test));
  if (check.message) answer.append(element('p', '', [check.path,check.message].filter(Boolean).join(' · ')));
  graph.append(pair, answer);
}

function showChecks(s) {
  if (analysis.status) {
    graph.append(element('p', 'explain', analysis.status));
    return;
  }
  const row = analysis.rows[current];
  const total = kind => analysis.rows.reduce((sum, r) => sum + r.runtime.filter(c => c.kind === kind).length, 0);
  graph.append(element('div', 'legend', total('Checked') + ' checked  ·  ' + total('Skipped') + ' skipped  ·  in the whole recording'));
  const at = s.at, text = files.get(s.file)?.text?.slice(at.start, at.end);
  if (text) graph.append(element('div', 'subject', text));
  if (row.relies.length) {
    const facts = element('div', 'steps facts');
    facts.append(element('span', '', 'Relies on'), ...row.relies.map(r => element('code', '', r)));
    graph.append(facts);
  }
  const traps = {
    TypeMismatch: 'The program stops if the value has the wrong type.',
    NullDeref: 'The program stops if the value is missing.',
    IntegerOverflow: 'The program stops if the number is outside the allowed range or has a fractional part.'
  };
  for (const check of row.runtime) {
    const card = element('div', 'answer check ' + check.kind);
    card.append(element('strong', '', check.kind));
    if (check.trap) card.append(element('code', 'trap', check.trap));
    if (check.kind === 'Cast') card.append(element('span', '', 'to ' + check.message));
    else card.append(element('p', '', check.message));
    if (traps[check.trap]) card.append(element('span', '', traps[check.trap]));
    graph.append(card);
  }
  if (!row.runtime.length) graph.append(element('p', 'explain', row.relies.length
    ? 'The compiler added no check to this operation.' : 'This operation has no runtime checks.'));
  graph.append(element('p', 'explain', 'Shared functions and the virtual machine can also make checks that don’t appear here.'));
}

function showAnalysis(s) {
  const storage = view === 'storage', row = analysis.rows[current];
  const ids = matches[view];
  selector.hidden = view !== 'diff' || attempts.length < 3;
  $('topic').textContent = view === 'diff' ? 'Storage changes' : view === 'checks' ? 'Checks at run time' : storage ? 'Storage' : 'Type comparisons';
  $('advance').textContent = view === 'diff' ? 'Next change →' : view === 'checks' ? 'Next check →' : storage ? 'Next value →' : 'Next comparison →';
  $('advance').disabled = !ids.length || ids.length === 1 && ids[0] === current;
  viewport.scrollTop = 0;
  if (view === 'diff') return showDiff();
  if (view === 'checks') return showChecks(s);
  if (storage && analysis.status) {
    graph.append(element('p','explain', analysis.status));
    return;
  }
  const info = storage
    ? 'Typed code  ·  ' + analysis.entry + '  ·  Pass ' + analysis.selected + ' of ' + analysis.passes
    : 'Assignment checks  ·  ' + row.checks.length + ' at this step';
  graph.append(element('div','legend',info));
  if (!storage) for (const check of row.checks) comparison(check);

  function values(i) {
    const r = analysis.rows[i];
    const list = storage ? r.slots : r.values;
    for (const v of list) {
      const card = panel(storage ? v.location + (v.index == null ? '' : ' #' + v.index) :
        i === current ? 'HIL type' : 'Input type', storage ? 'target' : 'source');
      if (i !== current) card.firstChild.append(link(i, 'Step ' + (i+1) + ' ↗'));
      const title = element('div', 'varName');
      title.append(element('strong','',v.name));
      const text = storage ? r.values.find(t => t.name === v.name)?.text : v.text;
      if (text) title.append(element('code','',text));
      card.append(title);
      if (v.node != null) card.append(branch(v.node));
      graph.append(card);
    }
    return list.length;
  }
  const own = values(current);
  if (!own && (storage || !row.checks.length)) {
    graph.append(element('p','explain', storage
      ? 'The recording shows no storage here. The compiler assigns storage only to operations it reaches as it translates HIL into lower-level code.'
      : 'This operation has no recorded result type or assignment check.'));
  }
  for (const i of s.inputs) values(i);
  if (!storage && row.checks.length)
    graph.append(element('p','explain','Each comparison shows how the compiler checked two types. Later checks can narrow the result.'));
  if (storage)
    graph.append(element('p','explain','These locations and field numbers come from the stage before the compiler assigns registers. It can use an expression directly without storing it in a local variable.'));
}

let structure = true;
function showGraph(s, adjacent) {
  const oldY = viewport.scrollTop;
  graph.replaceChildren();
  for (const v of views) $(v).setAttribute('aria-pressed', v === view);
  $('analysisBar').hidden = view === 'hil';
  $('build').firstElementChild.hidden = view !== 'hil';
  viewport.setAttribute('aria-label', $(view).textContent);
  graph.className = view === 'hil' ? (structure ? 'tree' : '') : 'analysis';
  if (inMachine()) {
    $('topic').textContent = $(view).textContent;
    $('advance').textContent = 'Next expression →';
    $('advance').disabled = extent() <= 1;
    selector.hidden = true;
    viewport.scrollTop = 0;
    return machine.show();
  }
  if (view !== 'hil') return showAnalysis(s);
  $('structure').setAttribute('aria-pressed', structure);
  $('order').setAttribute('aria-pressed', !structure);
  if (structure) {
    showStructure(s, adjacent);
    if (!following) viewport.scrollTop = oldY;
    return;
  }
  const first = Math.max(0, current - 99);
  if (first) graph.append(link(first - 1, '↑ Earlier steps'));
  const rows = new Map();
  for (let i = first; i <= current; i++) {
    const op = steps[i];
    if (i === first || steps[i - 1].function !== op.function) {
      const fn = functions.get(op.function);
      const header = element('div', 'scopeTitle');
      header.innerHTML = spineIcon;
      header.append(document.createTextNode(fn.kind === 'Module' ? fn.file : fn.name));
      header.append(element('span', '', fn.kind));
      graph.append(header);
    }
    const row = element('button', 'op ' + op.color);
    row.title = op.instruction;
    row.onclick = () => jump(i);
    row.classList.toggle('active', i === current);
    row.classList.toggle('enter', i === current && adjacent);
    row.classList.toggle('producer', s.inputs.includes(i));
    row.append(element('span', 'index', label(i)), element('span', 'pin'));
    const card = element('div', 'card');
    card.append(element('span', 'tag', op.kind));
    const body = element('code');
    syntax(body, op.instruction.split('  ; ')[0].slice(0, 280));
    card.append(body);
    if (op.role) card.append(element('span', 'role', op.role));
    card.append(element('span', 'location', op.at.line ? 'L' + op.at.line : ''));
    row.append(card);
    graph.append(row);
    rows.set(i, row);
  }
  // Edges are local to the current window. All inputs remain jumpable in the inspector.
  const end = rows.get(current);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('edges');
  svg.setAttribute('aria-hidden', 'true');
  graph.append(svg);
  const center = row => row.offsetTop + row.offsetHeight / 2;
  const x = end.lastChild.offsetLeft + end.lastChild.offsetWidth - 1;
  for (const [k, input] of s.inputs.entries()) {
    const row = rows.get(input);
    if (!row) continue;
    const y = center(row), bottom = center(end), bend = x + 13 + (k % 3) * 7;
    const edge = document.createElementNS(svg.namespaceURI, 'path');
    edge.setAttribute('d', 'M'+x+' '+y+' Q'+bend+' '+y+' '+bend+' '+(y+12)+' V'+(bottom-12)+' Q'+bend+' '+bottom+' '+x+' '+bottom+' m5 -4 -5 4 5 4');
    svg.append(edge);
  }
  const tail = element('div', 'tail', current === n-1 ? '✓  Build complete' : '· · ·');
  graph.append(tail);
  viewport.scrollTop = following ? viewport.scrollHeight : oldY;
}
const seek = $('seek');
function ticks() {
  const canvas = $('ticks'), w = canvas.clientWidth, h = canvas.clientHeight;
  const ratio = devicePixelRatio || 1;
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const colors = getComputedStyle(document.documentElement);
  const count = Math.min(extent(), Math.floor(w / 3)), gap = w / count;
  for (let k = 0; k < count; k++) {
    const i = Math.round(k * (extent() - 1) / Math.max(1, count - 1));
    if (inMachine()) {
      const tone = machine.tick(i);
      ctx.fillStyle = i <= position() ? colors.getPropertyValue('--'+tone) : '#394353';
      const size = tone === 'flow' || tone === 'warning' ? 28 : tone === 'value' ? 20 : 11;
      ctx.fillRect(k*gap+1,(h-size)/2,Math.max(1,gap-2),size);
      continue;
    }
    const match = view === 'diff' ? diffSteps.has(i) : view === 'types' ? analysis.rows[i].checks.length : view === 'storage' ? analysis.rows[i].slots.length : view === 'checks' ? tested(analysis.rows[i]) : 0;
    const height = match ? 28 : view !== 'hil' ? 9 : firstScope.get(steps[i].function) === i ? 26 : i === current ? 24 : 15;
    ctx.fillStyle = match ? colors.getPropertyValue('--accent') : i <= current ? colors.getPropertyValue('--' + steps[i].color) : '#394353';
    ctx.fillRect(k * gap + 1, (h - height) / 2, Math.max(1, gap - 3), height);
  }
}
function draw(i,index) {
  const mapped = inMachine() ? machine.select(view,i,index) : i;
  i = Math.max(0, Math.min(n-1, mapped ?? i));
  const adjacent = i === current + 1;
  current = i;
  const s = steps[i];
  $('scope').value = s.function;
  const cursor = position(), size = extent();
  $('number').max = size;
  $('number').value = cursor+1;
  $('counter').lastElementChild.textContent = '/ '+size;
  seek.max = size-1;
  seek.value = cursor;
  seek.setAttribute('aria-valuetext', 'Step ' + (cursor+1) + ' of ' + size + ', ' + (inMachine()?machine.label(cursor):s.kind));
  $('start').disabled = $('prev').disabled = !cursor;
  $('end').disabled = $('next').disabled = cursor === size-1;
  $('play').disabled = size === 1;
  $('play').title = previewing ? 'Play from the start (Space)' : 'Play or pause (Space)';
  if (mapped == null) {
    showSource({...s,at:{line:0}});
    $('kind').textContent = 'Virtual machine instruction';
    $('form').textContent = 'No matching source line in HIL';
    $('instruction').textContent = machine.label(cursor);
    $('details').replaceChildren();
  } else {
    showSource(s);
    inspect(s);
  }
  showGraph(s, adjacent);
  ticks();
}
function playing(on) {
  clearInterval(timer);
  timer = null;
  if (on) {
    if (previewing || position() === extent()-1) move(0,true);
    previewing = false;
    timer = setInterval(() => {
      move(position()+1,true);
      if (position() === extent()-1) playing(false);
    }, 850 / Number($('rate').value));
  }
  $('play').innerHTML = on ? pause : play;
  $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
}
function jump(i) {
  previewing = false;
  playing(false);
  draw(i);
}
$('structure').onclick = () => { structure = true; showGraph(steps[current], false); };
$('order').onclick = () => { structure = false; showGraph(steps[current], false); };
$('start').onclick = () => move(0);
$('prev').onclick = () => move(position()-1);
$('next').onclick = () => move(position()+1);
$('end').onclick = () => move(extent()-1);
$('play').onclick = () => playing(!timer);
$('rate').onchange = () => { if (timer) playing(true); };
$('number').onfocus = () => playing(false);
$('number').onchange = e => move(Math.round(Number(e.target.value)) - 1);
$('scope').onchange = e => jump(firstScope.get(Number(e.target.value)));
$('files').onchange = e => jump(firstFile.get(e.target.value));
$('follow').onclick = () => {
  following = !following;
  $('follow').setAttribute('aria-pressed', following);
  if (following) draw(current);
};
seek.oninput = () => move(Number(seek.value));
seek.onpointermove = e => {
  const box = seek.getBoundingClientRect();
  const i = Math.max(0, Math.min(extent() - 1, Math.round((extent()-1)*(e.clientX-box.left)/box.width)));
  const preview = $('preview');
  preview.hidden = false;
  preview.textContent = inMachine() ? '#' + (i+1) + ' ' + machine.label(i) : '#' + label(i) + '  ' + steps[i].kind + ' · L' + steps[i].at.line;
  preview.style.left = Math.min(box.width-65, Math.max(65, e.clientX-box.left)) + 'px';
};
seek.onpointerleave = () => $('preview').hidden = true;
$('help').onclick = () => { playing(false); $('guide').showModal(); };
$('close').onclick = () => $('guide').close();
document.addEventListener('keydown', e => {
  if ($('guide').open || e.target.matches('select,input') || e.metaKey || e.altKey || e.ctrlKey) return;
  if (e.key === 'ArrowLeft') move(position()-1);
  else if (e.key === 'ArrowRight') move(position()+1);
  else if (e.key === 'Home') move(0);
  else if (e.key === 'End') move(extent()-1);
  else if (e.key === ' ' && !e.target.matches('button')) playing(!timer);
  else return;
  e.preventDefault();
});
window.addEventListener('resize', () => draw(current,inMachine()?position():undefined));
const fork = steps.findIndex((s,i) => i < 50 && s.kind === 'If' && s.regions.length === 2);
const focus = steps.findIndex((s,i) => i >= 4 && i < 14 && s.inputs.length && s.at.line);
structure = fork >= 0;
if (inMachine()) draw(0,Math.max(0,machine.first(view)));
else draw(matches[view]?.[0] ?? (fork >= 0 ? fork : matches.diff[0] ?? matches.types[0] ?? (focus === -1 ? Math.min(5, n-1) : focus)));
})();
