import {EditorState, Compartment} from '@codemirror/state';
import {EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, rectangularSelection} from '@codemirror/view';
import {history, historyKeymap, defaultKeymap, indentWithTab} from '@codemirror/commands';
import {bracketMatching, syntaxHighlighting, HighlightStyle, indentUnit} from '@codemirror/language';
import {javascript} from '@codemirror/lang-javascript';
import {autocompletion, closeBrackets, closeBracketsKeymap} from '@codemirror/autocomplete';
import {setDiagnostics} from '@codemirror/lint';
import {tags as t} from '@lezer/highlight';

const syntax = HighlightStyle.define([
  {tag:[t.keyword,t.controlKeyword,t.modifier,t.operatorKeyword],color:'#d4a1ff'},
  {tag:[t.string,t.regexp,t.special(t.string)],color:'#87e9b9'},
  {tag:[t.number,t.bool,t.null,t.atom],color:'#ffbd83'},
  {tag:[t.typeName,t.className,t.namespace],color:'#74c5ff'},
  {tag:[t.function(t.variableName),t.function(t.propertyName)],color:'#91dafe'},
  {tag:[t.propertyName,t.variableName],color:'#dae7ef'},
  {tag:[t.operator,t.punctuation,t.bracket],color:'#a7b9c6'},
  {tag:t.comment,color:'#869eac',fontStyle:'italic'}
]);
export function createEditor(parent, edit, run) {
  const locked = new Compartment();
  function state(source) {
    return EditorState.create({
      doc:source,extensions:[
        lineNumbers(),highlightActiveLineGutter(),EditorView.lineWrapping,history(),drawSelection(),rectangularSelection(),
        indentUnit.of('  '),javascript({typescript:true}),bracketMatching(),closeBrackets(),
        autocompletion({activateOnTyping:false}),highlightActiveLine(),syntaxHighlighting(syntax),
        locked.of(EditorState.readOnly.of(false)),
        EditorView.contentAttributes.of({'aria-label':'TypeScript source',tabindex:'0',
          'aria-description':'Press Escape then Tab to leave the editor. Press Control or Command and Enter to run.',
          spellcheck:'false','autocapitalize':'off','autocorrect':'off'}),
        EditorView.updateListener.of(u=>{if(u.docChanged)edit(u.state.doc.toString())}),
        keymap.of([{key:'Mod-Enter',run:()=>{run();return true}},...closeBracketsKeymap,...defaultKeymap,...historyKeymap,indentWithTab]),
        EditorView.theme({}, {dark:true})
      ]
    });
  }
  const view = new EditorView({parent,state:state('')});
  return {
    set(source){view.setState(state(source))},
    lock(value){view.dispatch({effects:locked.reconfigure(EditorState.readOnly.of(value))})},
    diagnose(items) {
      const max = view.state.doc.length;
      const diagnostics = items.filter(d=>d.start!=null && !d.path?.endsWith('/kn.ts')).map(d=>{
        const from=Math.min(max,Math.max(0,d.start));
        return {from,to:Math.min(max,from+Math.max(1,d.length||0)),source:d.externalCode||d.code,
          severity:d.severity==='warning'?'warning':'error',message:d.message};
      });
      view.dispatch(setDiagnostics(view.state,diagnostics));
    },
    focus(start=0,length=0){
      const doc=view.state.doc;
      const anchor=Math.max(0,Math.min(start,doc.length));
      view.dispatch({selection:{anchor,head:Math.min(anchor+length,doc.length)},scrollIntoView:true});
      view.focus();
    },
    resize(){view.requestMeasure()}
  };
}
