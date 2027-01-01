import { kn, result } from "./kn.ts";

let count = 0;
for (const rule of kn.rules({ prefix: "" })) {
  if (kn.implementations(rule).length > 0 &&
      kn.verifications(rule).length === 0) {
    count += 1;
  }
}
result.emit(count);
