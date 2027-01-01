// A VM exit tells us whether the code ran. The exercise also has a goal.
export function assessRun(item, draft, guided, result) {
  const {exit, error='', output=''}=result;
  const actual=output.replaceAll('\r\n','\n').replace(/\n$/,'');
  const expected=guided ? item.target ?? item.expected : item.expected;
  const base={actual,expected,matched:false,details:true,note:'',tone:'error'};
  if(exit!==0 || error){
    if(error.includes('GrantMissing'))return {...base,label:'Access denied',details:false,
      note:error.includes('console')?'This program needs permission to print. Turn on Console access and run it again.':'The browser host doesn’t offer the service this program needs. Use a host that provides it.'};
    if(exit===3 && error.includes('instruction budget'))return {...base,label:'Limit reached',details:false,
      note:'The program reached its instruction limit. Raise the limit or reduce the work, then run it again.'};
    if(error.includes('trap InvalidArray:'))return {...base,label:'Array error',
      note:'Check the array and the position you tried to use. The first item is at position 0. An empty array has no first item.'};
    return {...base,label:`Exit ${exit}`,note:error?'The program stopped. Check Technical details for the cause.':'The program returned exit code '+exit+'. Check the result and the code that returned it.'};
  }
  const note=actual?'':'The program finished without printing anything.';
  if(guided && item.off && (!draft.allow || draft.source!==item.src)){
    return {...base,label:'Check the task',tone:'mismatch',note:'Choose Reset this example. Leave the code unchanged, turn on Console access and run it again.'};
  }
  if(expected!==undefined && actual!==expected){
    return {...base,label:'Output differs',tone:'mismatch',note,compare:true};
  }
  if(expected===undefined)return {...base,label:'Finished',tone:'info',note};
  return {...base,matched:true,label:guided?'Output matches':'Success',tone:guided?'info':'good',note};
}
