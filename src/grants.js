// The CLI accepts standard services. An embedding app registers its own services separately.
export const grants=[
  {id:'console',name:'Console',action:'Read input or write messages.',rights:['read','write','delegate']},
  {id:'fs',name:'File system',action:'Read files, or write and append to them.',rights:['read','write','delegate']},
  {id:'clock',name:'Clock',action:'Read the time or wait for a timer.',rights:['invoke','delegate']},
  {id:'args',name:'Arguments',action:'Read arguments passed to the program.',rights:['invoke','delegate']},
  {id:'spawn',name:'Spawn',action:'Start a child with its own memory.',rights:['invoke','delegate']}
];

export function grantCommand(selected){
  const command=['caldril-run program.rmod'];
  for(const {id,rights} of grants){
    const chosen=rights.filter(right=>selected.has(id+':'+right));
    if(chosen.length)command.push('--allow '+id+':'+chosen.join(','));
  }
  return command.join(' ');
}
