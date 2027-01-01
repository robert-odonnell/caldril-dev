const destinations=[
  ['TypeScript playground','Edit TypeScript, run it in your browser and download the compiled program','/','sandbox editor browser host .rmod module share link compile and run'],
  ['Guided exercises','Practise permissions, types, instruction limits and promises','/tutorials','tutorials lessons guided'],
  ['Run your first program','Print a message and see how the host controls console access','/guide','get started hello world beginner'],
  ['Add Caldril to a .NET app','Install the SDK from NuGet and run TypeScript in C#','/embedding','native aot embedding embed quick start windows linux'],
  ['Look up a price','Let a TypeScript program read a catalog through a C# service','/embedding#catalog','grant permission ICatalog expose read'],
  ['C and C++ SDK','Download the libraries and build both examples with CMake','/embedding#native','install native host'],
  ['NuGet packages','Choose which package to install and where to save a run','/embedding#packages','Caldril.Durable Caldril.Durable.Memory Caldril.Durable.Files Caldril.Durable.Sql storage store PostgreSQL SQL Server'],
  ['Durable execution','Pause a program and resume it in a new process','/durable','save progress restore snapshot wait restart'],
  ['Try the approval example','Download a .NET project and approve or decline an expense','/durable#approval','durable files two processes'],
  ['Check for duplicate replies','See what happens when someone answers the same request twice','/durable#replies','duplicate conflict accepted retry idempotent decision'],
  ['Save and restore a snapshot','Find out when a host can pause a program and how to resume it','/durable#snapshots','durable suspended compatible restore'],
  ['Set limits across pauses','Limit waiting time, snapshot size and recovery work','/durable#limits','durable expiration timeout expire MaxWaitMs MaxSnapshotAgeMs MaxPauses MaxAttempts MaxRecoveryWork MaxSnapshotBytes'],
  ['Recover a run','Let another worker continue a program that stopped','/durable#recovery','DurableHost restart retries leases SweepAsync ProcessAsync ResumeAsync'],
  ['Build the command-line tools','Install the build tools for Windows or Linux and compile Caldril','/guide#install','build from source cli setup'],
  ['Run the family tree example','Use caldril-compile and caldril-run with familytree.ts','/guide#first','run program object file .rhil .rmod library'],
  ['Capabilities and grants','Choose permissions and copy the caldril-run command','/hosting#grants','--allow access console files fs clock arguments args spawn grant rights'],
  ['Pass on permissions','Choose which services a child program can use','/hosting#delegation','spawn child isolate delegate delegation'],
  ['Read a file','Give a program permission to read and print a message','/hosting#local','fs:read file access GrantMissing examples'],
  ['Providers','Find all the discounts a shop offers','/hosting#providers','classes interface library provide providers'],
  ['Host-defined services','Let a TypeScript program call a service in your .NET app','/hosting#services','register contract greet invoke grant'],
  ['Native functions','See which function a program calls in your host','/hosting#natives','natives CALL_NATIVE catalog'],
  ['Set a work limit','Limit instructions and allow console output','/guide#host','budget instruction limit access denied print limit reached --max-instructions'],
  ['Caldril compiler levels','Compare Caldril levels 2, 3 and 4 and see where level 1 fits','/guide#levels','TypeScript checks scores stricter fallback'],
  ['Fix common compile errors','Check a comparison, a loop or a missing array item','/guide#rules','var const let non-null assertion for in'],
  ['Rules for coding agents','Copy instructions for Caldril level 2, 3 or 4','/guide#agents','prompt AI'],
  ['Command-line tools','Find the command to compile, run, debug or inspect a program','/guide#tools','CLI caldril-index caldril-debug caldril-trace caldril-disassemble'],
  ['Choose a host','Use Caldril in .NET, C, C++ or a browser','/guide#embed','WebAssembly wasm host interface'],
  ['Follow a promise','See how a program stores a number and prints it later','/guide#trace','Map ReadonlyMap trace 443 steps'],
  ['Source repositories','Find the source code, tests and specification','/guide#source'],
  ['Code Mode MCP','Let a coding agent search sample data with TypeScript','/knowledge','Model Context Protocol'],
  ['Find rules with no linked test','Run a query on four sample rules in your browser','/knowledge#query','knowledge kn.ts missing tests'],
  ['Test the MCP server','Download the starter project and run it on your computer with Node.js','/knowledge#server','knowledge MCP local kn_describe kn_execute'],
  ['Connect a coding agent','Set up an MCP client to call the local server','/knowledge#client','stdio command server.mjs'],
  ...[
    ['hil','HIL','See how Caldril turns TypeScript into operations','high-level intermediate language'],
    ['types','Types','See how the compiler compares two types','type algebra'],
    ['storage','Storage','See where Caldril stores each value'],
    ['checks','Checks','Find the checks a program makes as it runs'],
    ['diff','Changes','Compare two stages of compilation','pass diff'],
    ['bytecode','Bytecode','Read the instructions the compiler produced'],
    ['verifier','Verifier','See how the virtual machine checked the instructions'],
    ['execution','Execution','Replay the 443 steps and see how the program prints 12']
  ].map(([id,label,description,terms])=>['Explorer · '+label,description,'/explorer#'+id,terms])
];

export function searchPages(query){
  const words=query.toLowerCase().trim().replace(/\?$/, '').split(/\s+/);
  // Let readers ask questions without dropping terms like C++, C# or fs:read.
  const queryTerms=words.filter(word=>!/^(how|what|where|why|do|does|can|i|my|a|an|the|to|is)$/.test(word));
  const terms=queryTerms.length?queryTerms:words;
  return destinations.filter(([label,description,,keywords=''])=>{
    const text=(label+' '+description+' '+keywords).toLowerCase();
    return terms.every(term=>text.includes(term));
  });
}
