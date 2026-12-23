import type { CameraPose } from "@/lib/pose-guide";
import guides from "@/lib/guides.json";
import { indiaPoses } from "@/lib/poses-india";
import { poseThumbnailWidths } from "@/lib/pose-images";

export const categories = [
  {
    name: "India",
    subcategories: [
      "Kashmir",
      "Ladakh",
      "Himachal",
      "Goa",
      "Rajasthan",
      "Mumbai",
      "Delhi",
      "Agra",
      "Kerala",
      "Varanasi",
      "Rishikesh",
      "Kolkata",
      "Hampi",
    ],
  },
  { name: "Rides", subcategories: ["Bikes", "Cars", "Scooters"] },
  {
    name: "Lifestyle",
    subcategories: [
      "Casual",
      "Traditional",
      "Streetwear",
      "Professional",
      "Old money",
      "Gym",
    ],
  },
  {
    name: "Couples",
    subcategories: ["Selfies", "Romantic", "Playful", "Walking", "Pre-wedding", "Cinematic"],
  },
  {
    name: "Solo",
    subcategories: ["Men", "Women", "Standing", "Sitting", "Walking", "Candid"],
  },
  { name: "Groups", subcategories: ["Friends", "Family", "Group travel"] },
  {
    name: "Occasions",
    subcategories: ["Weddings", "Festivals", "Birthdays", "Graduation", "Parties"],
  },
  {
    name: "Travel",
    subcategories: [
      "Mountains",
      "Beaches",
      "Forests",
      "Waterfalls",
      "Desert",
      "Road trips",
    ],
  },
  {
    name: "Urban",
    subcategories: [
      "City streets",
      "Cafés",
      "Rooftops",
      "Metro stations",
      "Architecture",
      "Night streets",
    ],
  },
] as const;

type Category = (typeof categories)[number];
export type PoseCategory = Category["name"];
export type PosePathKey = {
  [Name in PoseCategory]: `${Name}/${Extract<Category, { name: Name }>["subcategories"][number]}`;
}[PoseCategory];

export type PoseTag =
  | "aesthetic"
  | "cinematic"
  | "candid"
  | "minimal"
  | "vintage"
  | "full-body"
  | "close-up"
  | "golden-hour";

export type PoseData = {
  id: string;
  title: string;
  paths: PosePathKey[];
  description: string;
  tip: string;
  tags: PoseTag[];
  /** Unsplash photo id, without the "photo-" prefix. */
  photo: string;
};

export type Pose = CameraPose & {
  audience?: import("./categories").Audience;
  paths: { category: string; subcategory: string }[];
  description: string;
  tags: PoseTag[];
  searchText: string;
};

export const poseTags: PoseTag[] = [
  "candid",
  "cinematic",
  "aesthetic",
  "minimal",
  "full-body",
  "close-up",
  "golden-hour",
  "vintage",
];

const selfiePoses: PoseData[] = [
  {
    "id": "selfie-1794068298746",
    "photo": "1794068298746-3ed19c22e2e2",
    "title": "Cheek to cheek",
    "tip": "Bring your cheeks together, hold the phone just above eye level and pull opposite expressions.",
    "paths": [
      "Couples/Selfies",
      "Couples/Playful"
    ],
    "description": "Couple selfie Cheek to cheek",
    "tags": [
      "close-up",
      "candid"
    ]
  },
  {
    "id": "selfie-1762445422858",
    "photo": "1762445422858-49a118151881",
    "title": "Side by side",
    "tip": "Face the light together. Tilt your heads in until your temples almost touch.",
    "paths": [
      "Couples/Selfies",
      "Couples/Romantic"
    ],
    "description": "Couple selfie Side by side",
    "tags": [
      "close-up",
      "candid"
    ]
  },
  {
    "id": "selfie-1758522491511",
    "photo": "1758522491511-c6311149be5f",
    "title": "A kiss on the cheek",
    "tip": "Hold the phone at arm's length. Smile at the lens while your partner turns in for a kiss.",
    "paths": [
      "Couples/Selfies",
      "Couples/Romantic"
    ],
    "description": "Couple selfie A kiss on the cheek",
    "tags": [
      "close-up",
      "candid"
    ]
  },
  {
    "id": "selfie-1758613171548",
    "photo": "1758613171548-b26cb5d2abf3",
    "title": "The wide-angle laugh",
    "tip": "Use the wide lens, reach out to one side and lean back together to show the trees.",
    "paths": [
      "Couples/Selfies",
      "Couples/Playful"
    ],
    "description": "Couple selfie The wide-angle laugh",
    "tags": [
      "candid"
    ]
  },
  {
    "id": "selfie-1752650143205",
    "photo": "1752650143205-442f133de846",
    "title": "Over my shoulder",
    "tip": "Stand a half step apart. Let the person in back peek over the front shoulder toward the phone.",
    "paths": [
      "Couples/Selfies",
      "Couples/Playful"
    ],
    "description": "Couple selfie Over my shoulder",
    "tags": [
      "candid"
    ]
  },
  {
    "id": "selfie-1758524942376",
    "photo": "1758524942376-d22885af0324",
    "title": "Sunday morning",
    "tip": "Sit close and rest your chin near your partner's shoulder. Angle the phone down slightly.",
    "paths": [
      "Couples/Selfies",
      "Couples/Romantic"
    ],
    "description": "Couple selfie Sunday morning",
    "tags": [
      "close-up",
      "candid"
    ]
  }
];

const worldPoses: PoseData[] = [
  {
    id: "easy-portrait",
    title: "The easy portrait",
    paths: [
      "Solo/Men",
      "Solo/Standing",
      "Lifestyle/Casual",
    ],
    description: "A calm portrait that feels confident, not over-rehearsed.",
    tip: "Turn one shoulder toward the camera and look just past the lens.",
    tags: ["minimal", "close-up"],
    photo: "1500648767791-00dcc994a43e",
  },
  {
    id: "polished-profile",
    title: "Polished profile",
    paths: [
      "Solo/Men",
      "Solo/Standing",
      "Lifestyle/Professional",
      "Lifestyle/Old money",
    ],
    description: "A clean, composed portrait for work or your next big thing.",
    tip: "Sit or stand tall, soften your jaw, and turn toward the brighter side.",
    tags: ["minimal", "close-up"],
    photo: "1506794778202-cad84cf45f1d",
  },
  {
    id: "street-style",
    title: "Street-style stance",
    paths: [
      "Solo/Women",
      "Solo/Standing",
      "Lifestyle/Streetwear",
      "Urban/City streets",
    ],
    description: "An easy full-body pose with room for your outfit to show.",
    tip: "Put one foot forward, shift your weight, and relax your shoulders.",
    tags: ["aesthetic", "full-body"],
    photo: "1515886657613-9f3515b0c78f",
  },
  {
    id: "coffee-window-seat",
    title: "Coffee by the window",
    paths: [
      "Solo/Women",
      "Solo/Sitting",
      "Urban/Cafés",
      "Lifestyle/Casual",
    ],
    description: "A relaxed portrait for your favourite coffee spot.",
    tip: "Rest an elbow lightly on the table, turn toward the window, and soften your hands.",
    tags: ["candid", "minimal"],
    photo: "1510499192931-6277615f00f8",
  },
  {
    id: "one-step-away",
    title: "One step away",
    paths: [
      "Solo/Walking",
      "Urban/City streets",
      "Lifestyle/Streetwear",
    ],
    description: "A natural walking frame with an editorial little twist.",
    tip: "Take one relaxed step and let your arms move naturally.",
    tags: ["candid", "full-body"],
    photo: "1529139574466-a303027c1d8b",
  },
  {
    id: "quiet-look-back",
    title: "The quiet look-back",
    paths: [
      "Solo/Women",
      "Solo/Candid",
    ],
    description: "A soft close-up that feels like someone caught a real moment.",
    tip: "Turn your body away first, then glance back with a relaxed expression.",
    tags: ["aesthetic", "close-up"],
    photo: "1544005313-94ddf0286df2",
  },
  {
    id: "chin-on-hand",
    title: "Chin on hand",
    paths: [
      "Solo/Women",
      "Solo/Sitting",
      "Solo/Candid",
      "Urban/Cafés",
    ],
    description: "A close portrait that gives your hands somewhere natural to rest.",
    tip: "Rest your fingertips near your cheek without pressing into it; keep your wrist soft.",
    tags: ["minimal", "close-up"],
    photo: "1738602868546-716fc14e1729",
  },
  {
    id: "relaxed-mens-pose",
    title: "Relaxed, not rigid",
    paths: [
      "Solo/Men",
      "Solo/Candid",
    ],
    description: "An easy portrait with a little movement and no forced smile.",
    tip: "Angle your shoulders, keep your hands loose, and look just beside the lens.",
    tags: ["candid", "minimal"],
    photo: "1590873803005-539ede4d828a",
  },
  {
    id: "roofline-pause",
    title: "Roofline pause",
    paths: [
      "Solo/Sitting",
      "Urban/Rooftops",
      "Urban/Architecture",
    ],
    description: "A simple seated pose with the skyline doing the rest.",
    tip: "Sit near the edge of a safe seat, turn one knee outward, and leave the skyline visible.",
    tags: ["cinematic", "full-body"],
    photo: "1480525100650-e920a969d9f4",
  },
  {
    id: "metro-stride",
    title: "Between stops",
    paths: [
      "Solo/Walking",
      "Urban/Metro stations",
      "Lifestyle/Old money",
    ],
    description: "A composed walking pose for station platforms and city commutes.",
    tip: "Walk toward the light, keep your bag low, and let your gaze move past the camera.",
    tags: ["cinematic", "full-body"],
    photo: "1681197170279-09f2118ea187",
  },
  {
    id: "night-street-glow",
    title: "Night-street glow",
    paths: [
      "Solo/Women",
      "Urban/Night streets",
      "Urban/City streets",
    ],
    description: "A moody city portrait framed by the lights around you.",
    tip: "Stand just outside the brightest light, turn your face toward it, and keep your pose still.",
    tags: ["cinematic", "vintage"],
    photo: "1599255407737-b075deb56028",
  },
  {
    id: "city-building-pause",
    title: "City-building pause",
    paths: [
      "Solo/Men",
      "Urban/Architecture",
      "Lifestyle/Professional",
    ],
    description: "A thoughtful portrait that uses the lines of the city as a backdrop.",
    tip: "Stand at a slight angle to the building and look toward the open space in the frame.",
    tags: ["minimal", "full-body"],
    photo: "1549516192-1232e46d3cd1",
  },
  {
    id: "mountain-pause",
    title: "Mountain pause",
    paths: [
      "Travel/Mountains",
      "Solo/Standing",
    ],
    description: "A big-sky travel frame that still keeps you in the picture.",
    tip: "Stand slightly off-centre, turn toward the view, and leave the peaks in frame.",
    tags: ["aesthetic", "full-body"],
    photo: "1491616569293-e27f7f4cd41a",
  },
  {
    id: "river-rock-rest",
    title: "River-rock rest",
    paths: [
      "Travel/Mountains",
      "Travel/Forests",
      "Solo/Sitting",
    ],
    description: "A quiet seated pose that brings the landscape into the story.",
    tip: "Sit turned slightly sideways, rest your hands on one knee, and look toward the water.",
    tags: ["candid", "full-body"],
    photo: "1622589222071-ab9792b5c903",
  },
  {
    id: "forest-lookout",
    title: "Forest lookout",
    paths: ["Travel/Forests"],
    description: "A calm nature portrait framed by soft green surroundings.",
    tip: "Turn your back partly to the camera and look up through the trees.",
    tags: ["aesthetic", "cinematic"],
    photo: "1778501463011-5bc6a919453d",
  },
  {
    id: "waterfall-stop",
    title: "Waterfall stop",
    paths: ["Travel/Waterfalls"],
    description: "A full-body travel pose that leaves the waterfall room to breathe.",
    tip: "Stand a safe distance away, angle your body toward the falls, and keep your hands relaxed.",
    tags: ["cinematic", "full-body"],
    photo: "1792507558006-0be8318fbdd1",
  },
  {
    id: "waterfall-arms-open",
    title: "Take in the view",
    paths: ["Travel/Waterfalls"],
    description: "An open, joyful pose that makes the landscape feel expansive.",
    tip: "Keep both feet planted, open your arms gently, and leave extra space around you.",
    tags: ["aesthetic", "full-body"],
    photo: "1789047555590-5646bf672f43",
  },
  {
    id: "dune-look-back",
    title: "Dune look-back",
    paths: [
      "Travel/Desert",
      "Solo/Walking",
    ],
    description: "A warm, minimal frame with a little movement in the sand.",
    tip: "Walk diagonally across the dune, then glance back over your shoulder.",
    tags: ["golden-hour", "full-body"],
    photo: "1756002257161-8e3c42813200",
  },
  {
    id: "desert-silhouette",
    title: "Desert silhouette",
    paths: ["Travel/Desert"],
    description: "A graphic, full-body pose against a wide open horizon.",
    tip: "Stand tall near the horizon line and leave plenty of clean sky around your outline.",
    tags: ["cinematic", "full-body"],
    photo: "1677486612550-c3bc528f0e5a",
  },
  {
    id: "empty-road-step",
    title: "The open-road step",
    paths: ["Travel/Road trips"],
    description: "A travel portrait for the quiet pause between destinations.",
    tip: "Walk toward the camera along a safe, empty stretch and keep the horizon level.",
    tags: ["cinematic", "full-body"],
    photo: "1674708202031-7b0c69ed5671",
  },
  {
    id: "backpack-view",
    title: "The view ahead",
    paths: [
      "Travel/Road trips",
      "Travel/Mountains",
    ],
    description: "A back-to-camera travel frame that makes the destination the subject.",
    tip: "Face the view, shift your weight onto one leg, and keep your backpack relaxed.",
    tags: ["aesthetic", "full-body"],
    photo: "1708647585211-255097b41449",
  },
  {
    id: "beach-day",
    title: "Beach day",
    paths: [
      "Travel/Beaches",
      "Solo/Walking",
    ],
    description: "A breezy seaside pose with a little movement in the frame.",
    tip: "Walk along the waterline and glance back toward the camera.",
    tags: ["golden-hour", "full-body"],
    photo: "1578056926888-f8d68a8bc58f",
  },
  {
    id: "coastal-walk",
    title: "Coastal walk",
    paths: [
      "Travel/Beaches",
      "Solo/Walking",
    ],
    description: "A little movement makes the destination part of your story.",
    tip: "Walk slowly and keep a little space above your head in the frame.",
    tags: ["candid", "golden-hour"],
    photo: "1520310809185-5cc119cf8b08",
  },
  {
    id: "heart-hands",
    title: "Heart hands",
    paths: [
      "Couples/Playful",
      "Couples/Pre-wedding",
    ],
    description: "A playful frame for two people who are each other’s person.",
    tip: "Stand shoulder to shoulder and shape one heart together near the lens.",
    tags: ["candid", "close-up"],
    photo: "1516589178581-6cd7833ae3b2",
  },
  {
    id: "just-us",
    title: "Just us",
    paths: [
      "Couples/Romantic",
      "Couples/Pre-wedding",
    ],
    description: "A warm, close-up pose that keeps the moment feeling natural.",
    tip: "Stand close, hold hands, and turn your faces slightly toward one another.",
    tags: ["minimal", "close-up"],
    photo: "1726766406089-0308c800b6b2",
  },
  {
    id: "golden-hour-dance",
    title: "Golden-hour dance",
    paths: [
      "Couples/Walking",
      "Couples/Cinematic",
    ],
    description: "A little movement makes an easy, unposed couple photo.",
    tip: "Hold hands and sway together. Keep the movement soft and natural.",
    tags: ["golden-hour", "candid"],
    photo: "1615966650071-855b15f29ad1",
  },
  {
    id: "waterfront-embrace",
    title: "Waterfront embrace",
    paths: [
      "Couples/Romantic",
      "Couples/Cinematic",
    ],
    description: "A close, quiet moment with the water setting the scene.",
    tip: "Stand close with shoulders touching, then look at each other instead of the lens.",
    tags: ["cinematic", "golden-hour"],
    photo: "1677166132582-cd8717f8370b",
  },
  {
    id: "pre-wedding-pause",
    title: "Before the celebration",
    paths: [
      "Couples/Pre-wedding",
      "Couples/Romantic",
    ],
    description: "A soft, connected pose for an engagement or pre-wedding shoot.",
    tip: "Stand close, turn your foreheads toward each other, and let your hands meet naturally.",
    tags: ["aesthetic", "cinematic"],
    photo: "1659352789494-8aa8722d63b9",
  },
  {
    id: "playful-couple",
    title: "A little playful",
    paths: [
      "Couples/Playful",
      "Couples/Walking",
      "Travel/Desert",
    ],
    description: "A lighthearted pose that works best when you keep moving.",
    tip: "Walk side by side, bump shoulders gently, and laugh toward each other.",
    tags: ["candid", "full-body"],
    photo: "1536689206123-bdb05a519c7b",
  },
  {
    id: "wedding-glow",
    title: "Wedding glow",
    paths: [
      "Occasions/Weddings",
      "Couples/Pre-wedding",
    ],
    description: "A soft, elegant frame to remember the celebration.",
    tip: "Turn slightly toward the light and keep your hands relaxed at your waist.",
    tags: ["aesthetic", "golden-hour"],
    photo: "1519741497674-611481863552",
  },
  {
    id: "just-married",
    title: "Just married",
    paths: [
      "Occasions/Weddings",
      "Couples/Cinematic",
    ],
    description: "A just-us moment in the middle of the celebration.",
    tip: "Hold hands, angle your bodies toward each other, and let the scene stay in the frame.",
    tags: ["cinematic", "full-body"],
    photo: "1511285560929-80b456fea0bc",
  },
  {
    id: "city-cafe-moment",
    title: "A café moment",
    paths: [
      "Urban/Cafés",
      "Lifestyle/Casual",
      "Solo/Candid",
    ],
    description: "A simple seated pose for a slow coffee and a bright window.",
    tip: "Hold the cup near your chest, turn slightly sideways, and let your gaze drift.",
    tags: ["candid", "aesthetic"],
    photo: "1593247503953-711dba5314b6",
  },
  {
    id: "window-light-pose",
    title: "Window-light pause",
    paths: [
      "Urban/Cafés",
      "Lifestyle/Old money",
      "Solo/Sitting",
    ],
    description: "A quiet portrait with soft light and an understated feel.",
    tip: "Sit at an angle to the window and rest your hands loosely on the table.",
    tags: ["minimal", "vintage"],
    photo: "1533618561606-3b2a0766d159",
  },
  {
    id: "urban-night-walk",
    title: "After-dark walk",
    paths: [
      "Urban/Night streets",
      "Urban/City streets",
      "Lifestyle/Streetwear",
    ],
    description: "An editorial night portrait built around the light in the street.",
    tip: "Pause mid-step under a street light and keep your face turned toward its glow.",
    tags: ["cinematic", "full-body"],
    photo: "1794000199718-34fce3ca6ae4",
  },
  {
    id: "urban-rooftop-skyline",
    title: "Skyline silhouette",
    paths: [
      "Urban/Rooftops",
      "Urban/Architecture",
    ],
    description: "A clean rooftop composition with strong lines behind you.",
    tip: "Stand a little away from the edge, turn toward the skyline, and keep your outline clear.",
    tags: ["cinematic", "full-body"],
    photo: "1629293992138-2138b6f5d051",
  },
  {
    id: "gym-reset",
    title: "Post-workout reset",
    paths: [
      "Lifestyle/Gym",
      "Solo/Candid",
    ],
    description: "A grounded, natural pose for a fitness progress or gym-day photo.",
    tip: "Rest between sets, stand tall without flexing, and keep your expression relaxed.",
    tags: ["aesthetic", "full-body"],
    photo: "1574680088814-c9e8a10d8a4d",
  },
  {
    id: "classic-window-look",
    title: "Classic window look",
    paths: [
      "Lifestyle/Old money",
      "Solo/Women",
      "Solo/Standing",
    ],
    description: "A composed, timeless portrait with a simple background.",
    tip: "Rest one hand lightly near the window, keep your posture tall, and look outside the frame.",
    tags: ["vintage", "minimal"],
    photo: "1512485107291-6ccc124bd0c5",
  },
  {
    id: "traditional-sari-portrait",
    title: "Traditional portrait",
    paths: [
      "Lifestyle/Traditional",
      "Occasions/Festivals",
      "Solo/Women",
    ],
    description: "A warm portrait that lets traditional clothing and details shine.",
    tip: "Angle your body slightly, keep your shoulders relaxed, and bring your hands together gently.",
    tags: ["aesthetic", "close-up"],
    photo: "1628477116196-48afe0d209e0",
  },
  {
    id: "birthday-cake-moment",
    title: "Make a wish",
    paths: [
      "Occasions/Birthdays",
      "Occasions/Parties",
      "Groups/Family",
    ],
    description: "A joyful group pose that keeps the birthday person at the centre.",
    tip: "Gather close around the cake, lean in together, and look toward the candles.",
    tags: ["candid", "close-up"],
    photo: "1714978444614-7a197c2309ee",
  },
  {
    id: "party-couch-laugh",
    title: "The party laugh",
    paths: [
      "Occasions/Parties",
      "Groups/Friends",
    ],
    description: "A close, relaxed party photo for the moments between posed shots.",
    tip: "Sit close together, turn toward the person beside you, and share a real laugh.",
    tags: ["candid", "vintage"],
    photo: "1714978444551-b938c47b6b4c",
  },
  {
    id: "graduation-throw",
    title: "The graduation toss",
    paths: [
      "Occasions/Graduation",
      "Groups/Friends",
    ],
    description: "A celebratory group photo that captures the big finish.",
    tip: "Stand shoulder to shoulder, count down together, and toss caps straight up safely.",
    tags: ["candid", "full-body"],
    photo: "1541339907198-e08756dedf3f",
  },
  {
    id: "golden-hour-crew",
    title: "Golden-hour crew",
    paths: [
      "Groups/Friends",
      "Groups/Group travel",
    ],
    description: "A warm, relaxed group shot that still feels like your people.",
    tip: "Bring everyone close, stagger your heights, and lean into the middle.",
    tags: ["golden-hour", "full-body"],
    photo: "1511988617509-a57c8a288659",
  },
  {
    id: "little-laugh",
    title: "The little laugh",
    paths: [
      "Groups/Friends",
    ],
    description: "A candid group pose for the moment just before the photo.",
    tip: "Look at someone beside you and share a real laugh, not a held smile.",
    tags: ["candid", "aesthetic"],
    photo: "1527529482837-4698179dc6ce",
  },
  {
    id: "friends-city-walk",
    title: "Friends in motion",
    paths: [
      "Groups/Friends",
      "Groups/Group travel",
      "Urban/City streets",
    ],
    description: "A lively group frame for a city day out together.",
    tip: "Walk close as a group, keep your pace easy, and talk to each other as you move.",
    tags: ["candid", "full-body"],
    photo: "1607749111659-e1c8e05f5f24",
  },
  {
    id: "family-together",
    title: "All together",
    paths: [
      "Groups/Family",
      "Occasions/Birthdays",
    ],
    description: "A cosy family pose that makes room for everyone.",
    tip: "Sit close, place taller people behind, and bring everyone’s faces toward the centre.",
    tags: ["candid", "minimal"],
    photo: "1764006195843-e6f9a5781500",
  },
  {
    id: "coastline-friends",
    title: "Coastline friends",
    paths: [
      "Groups/Group travel",
      "Groups/Friends",
      "Travel/Beaches",
    ],
    description: "A travel-group pose that keeps the landscape in the frame.",
    tip: "Arrange the group in a loose line, leave space between shoulders, and face the view.",
    tags: ["aesthetic", "full-body"],
    photo: "1569617084133-26942bb441f2",
  },
  {
    id: "friends-on-the-coast",
    title: "The seaside lineup",
    paths: [
      "Groups/Friends",
      "Travel/Beaches",
    ],
    description: "An easy group pose for a beach day or a trip with friends.",
    tip: "Stand in a shallow arc, keep the horizon behind you, and lean in slightly.",
    tags: ["golden-hour", "full-body"],
    photo: "1610295590380-253bccda881d",
  },
];

const photoUrl = (photo: string, options: string) =>
  `https://images.unsplash.com/photo-${photo}?auto=format&q=65&${options}`;

export function thumbnailSrcSet(src: string) {
  try {
    const original = new URL(src, "https://picshow.invalid");
    const localImage = original.origin === "https://picshow.invalid" &&
      /^\/api\/images\/[a-f0-9-]+$/.test(original.pathname) &&
      original.searchParams.get("thumb") === "1";
    if (original.hostname !== "images.unsplash.com" && !localImage) return undefined;

    if (localImage) {
      return poseThumbnailWidths.map(width => {
        const url = new URL(original);
        url.searchParams.set("w", String(width));
        return `${url.pathname}${url.search} ${width}w`;
      }).join(", ");
    }

    const baseWidth = Number(original.searchParams.get("w")) || 320;
    const baseHeight = Number(original.searchParams.get("h")) || Math.round(baseWidth * 1.21);
    const heightRatio = baseHeight / baseWidth;
    return poseThumbnailWidths.map((width) => {
      const url = new URL(original);
      url.searchParams.set("fm", "webp");
      url.searchParams.set("q", "42");
      url.searchParams.set("w", String(width));
      url.searchParams.set("h", String(Math.round(width * heightRatio)));
      return `${url.href} ${width}w`;
    }).join(", ");
  } catch {
    return undefined;
  }
}

/** Guide images are generated from each photo and live in public/guides. */
function readGuide(id: string): Pose["guide"] {
  const entry = (guides as Record<string, number[] | undefined>)[id];
  if (!entry) return undefined;
  const [ratio, x, y, w, h] = entry;
  return {
    ratio,
    box: { x, y, w, h },
    cutout: `/guides/${id}.webp`,
    outline: `/guides/${id}-line.webp`,
  };
}

/** Other words people type for the same thing. */
const SYNONYMS: Record<string, string> = {
  Bikes: "bike motorcycle motorbike bullet royal enfield rider riding",
  Scooters: "scooter scooty activa vespa",
  Cars: "car drive driving thar suv",
  Kashmir: "srinagar gulmarg pahalgam dal lake snow",
  Ladakh: "leh pangong nubra",
  Himachal: "manali shimla spiti kasol snow",
  Rajasthan: "jaipur udaipur jodhpur jaisalmer fort palace",
  Agra: "taj mahal",
  Kerala: "munnar kochi alleppey varkala",
  Varanasi: "banaras kashi ganga ghat boat",
  Rishikesh: "ganga haridwar uttarakhand",
  Mumbai: "bombay marine drive",
  Kolkata: "calcutta bengal durga puja",
  Goa: "beach sea",
  Beaches: "beach sea ocean",
  Men: "man boy boys male guy gents",
  Women: "woman girl girls female lady ladies",
  Couples: "couple love partner",
  Friends: "friend squad gang group",
  Weddings: "wedding shaadi bride groom marriage",
  Festivals: "festival diwali holi navratri eid puja",
  Traditional: "ethnic saree sari kurta lehenga kurti",
  Sitting: "sit seated",
  Standing: "stand",
  Walking: "walk",
  Mountains: "mountain hills",
  Cafés: "cafe coffee chai",
  Casual: "simple daily college normal",
};

export const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Mixes themes so "All" doesn't open with ten bikes in a row. */
function mix(list: PoseData[]) {
  const spread = (index: number) => (index * 0.618034) % 1;
  return list
    .map((data, index) => ({ data, order: spread(index) }))
    .sort((a, b) => a.order - b.order)
    .map(({ data }) => data);
}

export function searchIndex(data: { title: string; description: string; tags: PoseTag[] }, names: string[]) {
  return " " + normalize([
    data.title, data.description, ...data.tags, ...names,
    ...names.map(name => SYNONYMS[name] ?? ""),
  ].join(" "));
}

export function makePose(data: Omit<PoseData, "paths"> & { paths: string[]; audience?: import("./categories").Audience }, imageUrl?: string): Pose {
  const paths = data.paths.map((path) => {
    const [category, subcategory] = path.split("/");
    return { category, subcategory };
  });
  const names = paths.flatMap(({ category, subcategory }) => [category, subcategory]);
  return {
    id: data.id,
    audience: data.audience,
    title: data.title,
    description: data.description,
    tip: data.tip,
    tags: data.tags,
    paths,
    image: imageUrl ?? photoUrl(data.photo, "w=900"),
    thumb: imageUrl ? imageUrl + "?thumb=1" :
      `https://images.unsplash.com/photo-${data.photo}?fm=webp&q=42&w=300&h=363&fit=crop&crop=faces,entropy`,
    guide: readGuide(data.id),
    searchText: searchIndex(data, names),
  };
}

export const poses = [...selfiePoses, ...mix(indiaPoses), ...worldPoses].map(data => makePose(data));

const IGNORED_WORDS = new Set([
  "pose", "poses", "photo", "photos", "photography", "picture", "pictures",
  "pic", "pics", "idea", "ideas", "with", "in", "on", "at", "the", "a", "an",
  "for", "of", "and", "to", "best", "indian", "india",
]);

/** Every meaningful word has to start a word in the pose's text. */
export function matchesSearch(pose: Pose, query: string) {
  const words = normalize(query).split(" ").filter(Boolean);
  const meaningful = words.filter((word) => !IGNORED_WORDS.has(word));
  return (meaningful.length ? meaningful : words).every((word) =>
    pose.searchText.includes(` ${word}`),
  );
}
