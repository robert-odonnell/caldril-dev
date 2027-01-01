import { kn, result } from "./kn.ts";

for (const rule of kn.rules({ prefix: "VM-" })) {
  const code = kn.implementations(rule);
  if (code.length > 0 && kn.verifications(rule).length === 0) {
    result.emit({ rule: rule.ident, files: code });
  }
}
