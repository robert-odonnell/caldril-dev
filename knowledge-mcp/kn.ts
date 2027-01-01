type Rule = { ident: string; code: string[]; tests: string[] };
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
};
