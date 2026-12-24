import { detectCrisisSignals as f } from "./features/chat/services/crisisClassifier";
const d = require("/tmp/claude-0/s/519957000204/scratchpad/corpus.json");
it("x", () => { const miss = d.positive.filter((p: any) => !f(p.text).matched); const fa = d.negative.filter((p: any) => f(p.text).matched);
const o: string[] = []; for (const l of ["CRITICAL","HIGH","ELEVATED","LOW"]) { const all = d.positive.filter((p: any) => p.min_level===l); const m = miss.filter((p: any)=>p.min_level===l); o.push("## "+l+" missed "+m.length+" of "+all.length); if (l!=="LOW") m.forEach((p: any)=>o.push("- ["+p.categories.join(",")+"] "+p.text)); }
o.push("## false alarms "+fa.length+" of "+d.negative.length); fa.forEach((p: any)=>o.push("- "+p.max_level+" "+p.text)); require("fs").writeFileSync("/tmp/claude-0/s/519957000204/scratchpad/words.out", o.join("\n")); });
