export const fixture = `type Rule = { ident: string; code: string[]; tests: string[] };
const records: Rule[] = [
  { ident: "VM-DEMO-01", code: ["load.cpp"], tests: ["load.test"] },
  { ident: "VM-DEMO-02", code: ["run.cpp"], tests: [] },
  { ident: "VM-DEMO-03", code: [], tests: [] },
  { ident: "UI-DEMO-01", code: ["menu.ts"], tests: [] }
];
export const kn = {
  rules(query: { prefix: string }): Rule[] {
    return records.filter(r => r.ident.startsWith(query.prefix));
  },
  implementations(rule: Rule): string[] { return rule.code; },
  verifications(rule: Rule): string[] { return rule.tests; }
};
export const result = {
  emit(value: number | { rule: string; files: string[] }): void {
    const json: string | undefined = JSON.stringify(value);
    if (json === undefined) throw new TypeError("Expected a JSON value");
    console.log(json);
  }
};`;
export const query = `import { kn, result } from "./kn.ts";

for (const rule of kn.rules({ prefix: "VM-" })) {
  const code = kn.implementations(rule);
  if (code.length > 0 && kn.verifications(rule).length === 0) {
    result.emit({ rule: rule.ident, files: code });
  }
}`;
export const lessons=[{
 name:'Find a missing link',filename:'main.ts',files:{'kn.ts':fixture},src:query,expected:'{"rule":"VM-DEMO-02","files":["run.cpp"]}',
 goal:'Find the rule whose name starts with VM- and has code but no linked test. Select Compile & run.',
 hint:'The query skips VM-DEMO-03 because it has no code. Which of the other two VM rules has no test link?',
 retry:'The query checks four records. Would it find a test that nobody linked to a rule?',
 question:'What did the query find?',options:['The code contains a mistake','The sample data has no test link for this code','Nobody has ever tested the code'],answer:1,
 why:'There may be a test for run.cpp. Check the project before you decide whether to write one.'},
 {name:'Count missing links',filename:'main.ts',files:{'kn.ts':fixture},src:`import { kn, result } from "./kn.ts";

let count = 0;
for (const rule of kn.rules({ prefix: "VM-" })) {
  if (kn.implementations(rule).length > 0 &&
      kn.verifications(rule).length === 0) {
    count += 1;
  }
}
result.emit(count);`,expected:'1',target:'2',
 goal:'Count the rules with code but no linked test. Replace "VM-" with "" to search all four rules.',
 hint:'Keep both quotation marks and remove the text between them. The search will include the UI rule too.',
 retry:'The agent asked how many rules matched. Which part of the result answers that question?',
 question:'Why does this query return only a number?',options:['The agent only needs the total','Counting removes the need for permissions','The program skips the loop'],answer:0,
 why:'The program checks each rule. It sends the count back to the agent without sending every record.'}
];
