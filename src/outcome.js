// A VM exit tells us whether the code ran. The exercise also has a goal.
export function assessRun(item, draft, guided, result) {
  const {exit, error='', output=''}=result;
  const actual=output.replaceAll('\r\n','\n').replace(/\n$/,'');
  const expected=guided ? item.target ?? item.expected : item.expected;
  const base={actual,expected,matched:false,details:true,note:'',tone:'error'};
  if(exit!==0 || error){
    if(error.includes('GrantMissing'))return {...base,label:'Access denied',details:false,
      note:error.includes('console')?'The program tried to print. Turn on Console access and run it again.':'The program requested a service that this playground does not provide.'};
    if(exit===3 && error.includes('instruction budget'))return {...base,label:'Limit reached',details:false,
      note:'The program reached the instruction limit. Raise the limit or reduce the work, then run it again.'};
    return {...base,label:`Exit ${exit}`,note:'The program stopped while it was running.'};
  }
  const note=actual?'':'The program finished without printing anything.';
  if(guided && item.off && (!draft.allow || draft.source!==item.src)){
    return {...base,label:'Check the task',tone:'mismatch',note:'Reset this example, then turn on Console access without changing the code.'};
  }
  if(expected!==undefined && actual!==expected){
    return {...base,label:'Output differs',tone:'mismatch',note,compare:true};
  }
  if(expected===undefined)return {...base,label:'Finished',tone:'info',note};
  return {...base,matched:true,label:guided?'Output matches':'Success',tone:guided?'info':'good',note};
}
