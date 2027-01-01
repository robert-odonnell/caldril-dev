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
 goal:'Run the query against the four sample rules. Find a VM rule with code and no linked test.',
 hint:'Look at VM-DEMO-03. It has no implementation, so the query skips it.',
 retry:'Think about what the four records can tell you about tests outside the snapshot.',
 question:'What does the result tell you?',options:['The code is wrong','The index has no linked test for this implementation','No test exists anywhere'],answer:1,
 why:'A missing link is a reason to investigate. The test might exist outside this snapshot.'},
 {name:'Count missing links',filename:'main.ts',files:{'kn.ts':fixture},src:`import { kn, result } from "./kn.ts";

let count = 0;
for (const rule of kn.rules({ prefix: "VM-" })) {
  if (kn.implementations(rule).length > 0 &&
      kn.verifications(rule).length === 0) {
    count += 1;
  }
}
result.emit(count);`,expected:'1',target:'2',
 goal:'Count the rules with code and no linked test. Change the prefix from "VM-" to "" to include all four rules.',
 hint:'The empty prefix matches every rule. Both VM-DEMO-02 and UI-DEMO-01 have code and no linked test.',
 retry:'Look at the last line. What did the agent ask the program to send back?',
 question:'Why return just the count?',options:['The agent only needs the total','Counting removes the need for permissions','The VM skips the loop'],answer:0,
 why:'The program still checks each rule. It sends only the total to the agent.'}
];
