// Run with Node 22.18+ (native TypeScript stripping).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { subjects, match, advise, fit, framing, profile, profileKey } from "../src/lib/pose-match.ts";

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

// Advice: nothing to say for an exact match, a concrete step otherwise.
assert.equal(advise(couple, couple), null);
const apart = structuredClone(couple);
for (const p of new Set([...apart[1].face, ...apart[1].body])) p[0] += 400;
assert.equal(advise(apart, couple), "Move closer together");
const soloId = Object.keys(index).find(id => {
  const found = subjects(index[id]);
  return found.length === 1 && found[0].body && [11, 13, 15].every(i => found[0].body[i][2] >= 80);
});
const solo = subjects(index[soloId]);
const raised = structuredClone(solo);
const body = raised[0].body;
for (const i of [13, 15]) body[i] = [body[11][0], body[11][1] - (i === 13 ? 60 : 120), 100];
assert.match(advise(raised, solo) ?? "", /arm on the/);

// Fit: one person never fits a pair, and a reference fits itself best.
assert.ok(framing(subjects(index["bike-lean-mountain-cafe"])[0]) >= 3);
const me = profile(couple, scan.w, scan.h);
assert.equal(fit(couple.slice(0,1), profile(couple.slice(0,1), scan.w, scan.h), couple, scan), null);
assert.equal(fit(couple, me, couple, scan), 100);
const other = index["bride-groom-lights"];
assert.ok(fit(couple, me, subjects(other), other) < 100);
const faceOnly = couple.map(({face}) => ({face}));
assert.notEqual(profileKey(profile(faceOnly, 300, 400)), profileKey(me));
console.log("Pose match tests passed");
