import { parseAuthoringContext } from "../../../src/domain/authoring.ts";
Deno.test(
  "shared authoring contract rejects private extra fields and enforces source bounds",
  () => {
    const valid = parseAuthoringContext({
      brief: "Observe the fictional sign.",
    });
    if (valid.audience !== "" || valid.durationMinutes !== null)
      throw Error("source defaults changed");
    for (const value of [
      { brief: "x".repeat(4001) },
      { brief: "A walk", email: "private@example.test" },
    ]) {
      let rejected = false;
      try {
        parseAuthoringContext(value);
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error("invalid private source was accepted");
    }
  },
);
