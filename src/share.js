const sizeLimit = 32768;
export function encodeProgram(d, index, mode, origin) {
  if (d.source.length>sizeLimit) throw Error('To share this program, shorten it to 32,768 characters or fewer.');
  const data = JSON.stringify({v:1,i:index,s:d.source,b:d.budget,a:d.allow,l:d.level});
  const bytes = new TextEncoder().encode(data);
  let text='';
  for(const x of bytes) text+=String.fromCharCode(x);
  const path = mode==='knowledge' ? '/knowledge' : mode==='learn'?'/tutorials':'/';
  return origin+path+'#code='+btoa(text).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export function decodeProgram(hash,count) {
  const raw = hash.slice(6);
  if (!hash.startsWith('#code=') || raw.length>300000 || !/^[\w-]+$/.test(raw)) throw Error('Invalid link.');
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(
    Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))));
  if (data.v!==1 || !Number.isInteger(data.i) || data.i<0 || data.i>=count ||
      typeof data.s!=='string' || data.s.length>sizeLimit || typeof data.a!=='boolean' ||
      !Number.isSafeInteger(data.b) || data.b<0 || data.b>1000000 || ![2,3,4].includes(data.l)) throw Error('Unsupported program settings.');
  return {index:data.i,draft:{source:data.s,allow:data.a,budget:data.b,level:data.l}};
}
