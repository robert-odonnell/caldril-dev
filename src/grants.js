// The CLI accepts standard services. An embedding app registers its own services separately.
export const grants=[
  {id:'console',name:'Console',action:'Read input or print messages.',rights:['read','write','delegate']},
  {id:'fs',name:'File system',action:'Read a file, write to it or add text at the end.',rights:['read','write','delegate']},
  {id:'clock',name:'Clock',action:'Read the time or wait for a timer.',rights:['invoke','delegate']},
  {id:'args',name:'Arguments',action:'Read the values you pass in when the program starts.',rights:['invoke','delegate']},
  {id:'spawn',name:'Child programs',action:'Start a separate program with its own memory.',rights:['invoke','delegate']}
];

export function grantCommand(selected){
  const command=['caldril-run program.rmod'];
  for(const {id,rights} of grants){
    const chosen=rights.filter(right=>selected.has(id+':'+right));
    if(chosen.length)command.push('--allow '+id+':'+chosen.join(','));
  }
  return command.join(' ');
}
