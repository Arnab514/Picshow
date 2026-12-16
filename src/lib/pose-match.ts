// Pixel coordinates preserve angles in both portrait and landscape frames.
export type Point = [number, number, number];
type Person = Point[];
export type Scan = { w: number; h: number; people: Person[]; heads: Person[] };
export type Subject = { body?: Person; face: Person };
const distance = (a: Point, b: Point) => Math.hypot(a[0]-b[0], a[1]-b[1]);
export const faceSize = (p: Person) => Math.max(2, distance(p[0], p[1])*2.5, distance(p[4],p[5])*1.15);
const byX = (a: Subject,b: Subject) => a.face[2][0]-b.face[2][0];

export function subjects(scan: Scan): Subject[] {
  const bodies = scan.people.filter(p => p[0][2] >= 50 && Math.max(p[11][2],p[12][2]) >= 45)
    .map(body => ({ body, face: [body[5], body[2], body[0], body[9], body[8], body[7]] })).sort(byX);
  if (bodies.length === 2 && distance(bodies[0].face[2], bodies[1].face[2]) <
      Math.min(...bodies.map(b => faceSize(b.face))) * .55) bodies.pop();
  const heads = scan.heads.map(face => ({ face })).sort(byX);
  if (heads.length > bodies.length) return heads;
  if (heads.length === bodies.length) heads.forEach(({face},i) => { bodies[i].face = face; });
  return bodies;
}

const bones = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],
  [23,25],[25,27],[24,26],[26,28],[11,0],[12,0]];
const mirrorIndex = (i: number) => i === 0 ? i : i % 2 ? i+1 : i-1;

function angle(a: Point, b: Point, flip = false) {
  return Math.atan2(b[1]-a[1], (b[0]-a[0])*(flip ? -1 : 1));
}
function similarity(a: number, b: number) {
  return Math.max(0, 1-Math.acos(Math.max(-1, Math.min(1, Math.cos(a-b))))/1.65);
}

// Compare visible limb directions independent of camera distance. Penalize
// missing reference joints and compare two people's relative head positions.
export function match(live: Subject[], target: Subject[], flip = false) {
  if (!target.length || live.length !== target.length) return null;
  const refs = flip ? [...target].reverse() : target;
  let total = 0, weight = 0, seen = 0;
  for (const [i, ref] of refs.entries()) {
    const current = live[i];
    const a = current.face, b = ref.face;
    const eyes = (p: Person) => p[0][0] <= p[1][0] ? angle(p[0],p[1]) : angle(p[1],p[0]);
    total += similarity(eyes(a), eyes(b)*(flip ? -1 : 1));
    const yaw = (p: Person) => (p[2][0]-(p[0][0]+p[1][0])/2)/faceSize(p);
    total += Math.max(0, 1-Math.abs(yaw(a)-yaw(b)*(flip ? -1 : 1))*4);
    weight += 2;
    if (!ref.body) continue;
    if (!current.body) return null;
    for (const [j,k] of bones) {
      const u = ref.body[flip ? mirrorIndex(j) : j], v = ref.body[flip ? mirrorIndex(k) : k];
      if (Math.min(u[2], v[2]) < 55) continue;
      weight++;
      const x = current.body[j], y = current.body[k];
      if (Math.min(x[2], y[2]) < 50) continue;
      seen++;
      total += similarity(angle(x,y), angle(u,v,flip));
    }
  }
  if (refs[0].body && seen < 3*refs.length) return null;
  if (refs.length === 2) {
    const spacing = (pair: Subject[]) => distance(pair[0].face[2],pair[1].face[2]) /
      (faceSize(pair[0].face)+faceSize(pair[1].face));
    total += 2*Math.exp(-Math.abs(spacing(live)-spacing(refs))) +
      2*similarity(angle(live[0].face[2],live[1].face[2]), angle(refs[0].face[2],refs[1].face[2],flip));
    weight += 4;
  }
  return Math.round(100*total/weight);
}

const visible = (p: Point, min = 50) => p[2] >= min;
const eyeAngle = (p: Person) => p[0][0] <= p[1][0] ? angle(p[0],p[1]) : angle(p[1],p[0]);
export const faceRoll = eyeAngle;

/** How much of a person is in the photo: 0 face, 1 shoulders, 2 hips, 3 knees, 4 ankles. */
export function framing(subject: Subject) {
  const b = subject.body;
  if (!b) return 0;
  const either = (i: number, j: number) => visible(b[i]) || visible(b[j]);
  return either(27,28) ? 4 : either(25,26) ? 3 : either(23,24) ? 2 : either(11,12) ? 1 : 0;
}

/** Height difference between two people, in face sizes. */
function lift(pair: Subject[]) {
  if (pair.length !== 2) return 0;
  return Math.abs(pair[0].face[2][1]-pair[1].face[2][1]) /
    ((faceSize(pair[0].face)+faceSize(pair[1].face))/2);
}

export type Profile = { count: number; framing: number; landscape: boolean; lift: number };

export function profile(people: Subject[], w: number, h: number): Profile {
  const count = people.length;
  return {
    count,
    framing: count ? people.reduce((sum, p) => sum + framing(p), 0)/count : 0,
    landscape: w > h,
    lift: lift(people),
  };
}

/** Changes only when the scene changes, so suggestions stay put while people move. */
export const profileKey = (p: Profile) =>
  [p.count, Math.round(p.framing), p.landscape ? "L" : "P", p.count === 2 ? Math.min(3, Math.round(p.lift*2)) : 0].join(":");

/**
 * How well a reference suits the people in front of the camera (0–100):
 * same number of people, similar framing and orientation, a similar height
 * difference for pairs, and a posture that's easy to reach from where they are.
 */
export function fit(live: Subject[], liveProfile: Profile, target: Subject[], scan: Scan, flip = false) {
  if (!live.length || live.length !== target.length) return null;
  const ref = profile(target, scan.w, scan.h);
  let total = 3*(1-Math.min(1, Math.abs(ref.framing-liveProfile.framing)/3));
  total += ref.landscape === liveProfile.landscape ? 1 : .3;
  let weight = 4;
  if (live.length === 2) {
    total += 1.5*Math.exp(-Math.abs(ref.lift-liveProfile.lift)*1.5);
    weight += 1.5;
  }
  const ease = match(live,target,flip) ?? match(live,target.map(({face}) => ({face})),flip) ?? 50;
  total += 2*ease/100;
  weight += 2;
  return Math.round(100*total/weight);
}

const LIMBS: Record<string, string> = {
  "11,13": "arm", "13,15": "arm", "12,14": "arm", "14,16": "arm",
  "23,25": "leg", "25,27": "leg", "24,26": "leg", "26,28": "leg",
  "11,23": "body", "12,24": "body", "11,12": "shoulders", "11,0": "head", "12,0": "head",
};

/** One short instruction for the biggest visible difference, or null when it's close. */
export function advise(live: Subject[], target: Subject[], flip = false): string | null {
  if (!target.length || live.length !== target.length) return null;
  const refs = flip ? [...target].reverse() : target;
  let worst = { score: .78, text: "" };
  const consider = (score: number, text: string) => {
    if (score < worst.score) worst = { score, text };
  };
  if (refs.length === 2) {
    const spacing = (pair: Subject[]) => distance(pair[0].face[2],pair[1].face[2]) /
      (faceSize(pair[0].face)+faceSize(pair[1].face));
    const ratio = spacing(live)/Math.max(.05, spacing(refs));
    if (ratio > 1.3) consider(1/ratio, "Move closer together");
    else if (ratio < .7) consider(ratio, "Move a little apart");
  }
  for (const [i, ref] of refs.entries()) {
    const person = live[i];
    const who = refs.length === 2 ? (i === 0 ? "Left person: " : "Right person: ") : "";
    consider(similarity(eyeAngle(person.face), eyeAngle(ref.face)*(flip ? -1 : 1)), who + "Tilt your head like the guide");
    if (!ref.body || !person.body) continue;
    const body = person.body;
    const middle = (body[11][0]+body[12][0])/2;
    for (const [j,k] of bones) {
      const u = ref.body[flip ? mirrorIndex(j) : j], v = ref.body[flip ? mirrorIndex(k) : k];
      const x = body[j], y = body[k];
      if (!visible(u, 55) || !visible(v, 55) || !visible(x) || !visible(y)) continue;
      const a = angle(x,y), b = angle(u,v,flip);
      const limb = LIMBS[j+","+k];
      const side = (x[0]+y[0])/2 < middle ? "left" : "right";
      let text: string;
      if (limb === "arm") {
        const up = Math.sin(b)-Math.sin(a);
        text = Math.abs(up) > .35 ? `${up < 0 ? "Raise" : "Lower"} the arm on the ${side}` : `Adjust the arm on the ${side}`;
      } else if (limb === "leg") text = `Adjust the leg on the ${side}`;
      else if (limb === "head") text = "Tilt your head like the guide";
      else if (limb === "shoulders") text = "Turn your shoulders like the guide";
      else text = "Lean your body like the guide";
      consider(similarity(a,b), who + text);
    }
  }
  return worst.text || null;
}
