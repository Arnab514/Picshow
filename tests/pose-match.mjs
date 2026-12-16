// Run with Node 22.18+ (native TypeScript stripping).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { subjects, match } from "../src/lib/pose-match.ts";

const index = JSON.parse(readFileSync("public/pose-points.json", "utf8"));
const scan = index["couple-stairs-walk"];
const couple = subjects(scan);
assert.equal(couple.length, 2);
assert.equal(match(couple, couple), 100);
assert.equal(match([], couple), null);
assert.equal(match(couple.slice(0,1), couple), null);
assert.equal(match(couple, []), null);
const reversed = subjects({...scan, people: [...scan.people].reverse()});
assert.equal(match(reversed,couple),100);
const scaled = structuredClone(scan);
for (const points of [...scaled.people,...scaled.heads]) {
  for (const p of points) { p[0] = p[0]*2+50; p[1] = p[1]*2+15; }
}
assert.equal(match(subjects(scaled),couple),100);
assert.ok(match(subjects(index["bride-groom-lights"]),couple)<95);
const missing = structuredClone(couple);
for (const person of missing) for (const p of person.body) p[2]=0;
assert.equal(match(missing, couple), null);
const faces = couple.map(({face})=>({face}));
assert.equal(match(faces,faces),100);
assert.equal(match(faces,couple),null);
console.log("Pose match tests passed");
