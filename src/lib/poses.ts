export type PoseCategory =
  | "Wedding"
  | "Travel"
  | "Couples"
  | "Men"
  | "Women"
  | "Bike & Car"
  | "Friends"
  | "Professional"
  | "Festivals"
  | "Candid";

export type Pose = {
  id: string;
  title: string;
  category: PoseCategory;
  description: string;
  tip: string;
  image: string;
  count: string;
};

const image = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=85`;

export const poses: Pose[] = [
  {
    id: "just-married",
    title: "Just married",
    category: "Wedding",
    description: "A just-us moment in the middle of the celebration.",
    tip: "Stand close, hold hands, and turn your faces slightly toward one another.",
    image: image("photo-1511285560929-80b456fea0bc"),
    count: "01",
  },
  {
    id: "golden-hour-walk",
    title: "Golden hour walk",
    category: "Travel",
    description: "A little movement makes the destination part of your story.",
    tip: "Walk slowly side by side. Keep a little space above your heads.",
    image: image("photo-1533105079780-92b9be482077"),
    count: "02",
  },
  {
    id: "the-close-up",
    title: "Heart hands",
    category: "Couples",
    description: "A playful frame for two people who are each other’s person.",
    tip: "Stand shoulder to shoulder and shape one heart together near the lens.",
    image: image("photo-1516589178581-6cd7833ae3b2"),
    count: "03",
  },
  {
    id: "soft-portrait",
    title: "Street-style stance",
    category: "Women",
    description: "An easy full-body pose with room for your outfit to show.",
    tip: "Put one foot forward, shift your weight, and relax your shoulders.",
    image: image("photo-1515886657613-9f3515b0c78f"),
    count: "04",
  },
  {
    id: "city-stroll",
    title: "The easy portrait",
    category: "Men",
    description: "A calm portrait that feels confident, not over-rehearsed.",
    tip: "Turn one shoulder toward the camera and look just past the lens.",
    image: image("photo-1500648767791-00dcc994a43e"),
    count: "05",
  },
  {
    id: "bike-pause",
    title: "Ride into sunset",
    category: "Bike & Car",
    description: "A road-trip frame with you and your favourite machine.",
    tip: "Stand beside the bike, rest one hand lightly on it, and angle your body.",
    image: image("photo-1558981806-ec527fa84c39"),
    count: "06",
  },
  {
    id: "best-day-together",
    title: "Golden hour crew",
    category: "Friends",
    description: "A warm, relaxed group shot that still feels like your people.",
    tip: "Bring everyone close, stagger your heights, and lean into the middle.",
    image: image("photo-1511988617509-a57c8a288659"),
    count: "07",
  },
  {
    id: "the-in-between",
    title: "The in-between",
    category: "Candid",
    description: "A soft, unhurried portrait with a little room to breathe.",
    tip: "Turn slightly away, then look back toward the light.",
    image: image("photo-1517841905240-472988babdf9"),
    count: "08",
  },
  {
    id: "festival-glow",
    title: "Festival glow",
    category: "Festivals",
    description: "A graceful traditional portrait with a simple, elegant stance.",
    tip: "Angle your body, bring your hands together gently, and lift your chin.",
    image: image("photo-1610030469983-98e550d6193c"),
    count: "09",
  },
  {
    id: "studio-light",
    title: "Polished profile",
    category: "Professional",
    description: "A clean, composed portrait for work or your next big thing.",
    tip: "Sit or stand tall, soften your jaw, and turn toward the brighter side.",
    image: image("photo-1506794778202-cad84cf45f1d"),
    count: "10",
  },
  {
    id: "one-step-away",
    title: "One step away",
    category: "Women",
    description: "A natural walking frame with an editorial little twist.",
    tip: "Take one relaxed step and let your arms move naturally.",
    image: image("photo-1529139574466-a303027c1d8b"),
    count: "11",
  },
  {
    id: "the-little-laugh",
    title: "The little laugh",
    category: "Friends",
    description: "A candid group pose for the moment just before the photo.",
    tip: "Look at someone beside you and share a real laugh, not a held smile.",
    image: image("photo-1527529482837-4698179dc6ce"),
    count: "12",
  },
];

export const categories: Array<"All poses" | PoseCategory> = [
  "All poses",
  "Women",
  "Men",
  "Couples",
  "Friends",
  "Travel",
  "Wedding",
  "Bike & Car",
  "Professional",
  "Festivals",
  "Candid",
];
