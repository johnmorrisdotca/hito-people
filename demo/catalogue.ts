// Everything the demo can show: each has a name, an address of its own, a picture on a card, and the choices of `<hito-people>` that show it.
import type { Options } from "../src/attrs.ts";
import { CLOTHES, CLOTHES_NAMES, POSE_NAMES, type Pose, UNIFORM_NAMES, UNIFORMS } from "../src/names.ts";

export const KINDS = ["groups", "doing", "wearing", "crews", "water", "beings"] as const;
export type Kind = (typeof KINDS)[number];
type Both = readonly [english: string, japanese: string];

export interface Item {
  id: string;
  kind: Kind;
  name: Both;
  about: Both;
  options: Options;
}

const DOING: Record<Exclude<Pose, "swim" | "snorkel" | "tread">, readonly [id: string, english: string, japanese: string]> = {
  stand: ["standing", "Looks about, shifts their weight and takes a small step now and then.", "周りを見て、重心を移し、ときどき小さく足を動かします。"],
  watch: ["watching", "Looks up at something in front of them, as visitors do at a window.", "窓の前の来館者のように、正面のものを見上げます。"],
  point: ["pointing", "Points something out, lowers the arm and points again.", "指をさし、腕を下ろし、また指をさします。"],
  phone: ["filming", "Films with a phone for a moment, then puts it down and looks.", "スマホで少し撮ってから、下ろして眺めます。"],
  cheer: ["cheering", "Throws their arms up, claps and dances.", "両腕を上げ、手をたたき、踊ります。"],
  touch: ["touching-glass", "Puts a hand on the glass, and takes it off again.", "ガラスに手を当てて、また離します。"],
  walk: [
    "walking",
    "Walks with feet that stay where they are put down, here on a treadmill.",
    "着いた足がすべらない歩き方です。ここではウォーキングマシンの上を歩いています。",
  ],
  palm: ["holding-something", "Holds out an open hand. In your scene the hand can carry something.", "手のひらを差し出します。シーンの中で物を載せられます。"],
  wrist: ["checking-a-watch", "Looks at a watch on the left wrist.", "左手首の腕時計を見ます。"],
  lean: ["leaning-on-a-railing", "Rests both arms on a railing and looks out.", "手すりに両腕を載せて、遠くを眺めます。"],
  sit: ["sitting", "Sits, talks, drinks and leans forward.", "座って話し、飲み物を飲み、前にかがみます。"],
  recline: ["leaning-back", "Leans back in a seat, as in a cinema.", "映画館の席のように、背もたれに寄りかかります。"],
  ride: ["sitting-in-a-car", "Sits low with the legs forward, as in a car.", "車の座席のように、足を前に出して低く座ります。"],
  lie: ["lying-down", "Lies on a lounger, bends a knee and puts the arms behind the head.", "寝椅子に寝そべり、ひざを曲げ、腕を頭の後ろに回します。"],
};

// seeds whose people are in the middle of it when the picture stands still
const DOING_SEEDS = [3, 14, 4, 10, 5, 13, 6, 9, 6, 9, 1, 3, 8, 2];
const doing = Object.entries(DOING).map(
  ([pose, [id, english, japanese]], i): Item => ({
    id,
    kind: "doing",
    name: POSE_NAMES[pose as Pose],
    about: [english, japanese],
    options: { scene: "person", pose: pose as Pose, seed: DOING_SEEDS[i] },
  }),
);
const CLOTHES_ABOUT: Both = ["Everyday clothes with folds and seams, in colours that chance picks.", "しわや縫い目のある普段着です。色は自動で選ばれます。"];
const clothes = CLOTHES.map(
  (one, i): Item => ({
    id: one === "tshirt" ? "t-shirt" : one,
    kind: "wearing",
    name: CLOTHES_NAMES[one],
    about: CLOTHES_ABOUT,
    options: { scene: "person", pose: "stand", clothes: one, seed: i + 1 },
  }),
);
const CREW_JOBS = ["gardener", "pilot", "engineer", "host", "medic"] as const;
const crews = UNIFORMS.map(
  (uniform, i): Item => ({
    id: `${uniform}-uniform`,
    kind: "crews",
    name: UNIFORM_NAMES[uniform],
    about: [
      "A uniform designed for this package. The job of the wearer gives it its second colour.",
      "このパッケージのためにデザインした制服です。担当によって差し色が変わります。",
    ],
    options: { scene: "person", pose: "stand", uniform, job: CREW_JOBS[i], seed: i + 2 },
  }),
);

export const ITEMS: readonly Item[] = [
  {
    id: "visitors",
    kind: "groups",
    name: ["Visitors in a hall", "館内の来館者"],
    about: [
      "People alone, in pairs and as families who stroll, stop at the glass, look, point, film, talk and walk on.",
      "ひとり、ふたり連れ、家族連れの人たちが歩き、窓の前で止まり、眺め、指をさし、撮影し、話して、また歩きます。",
    ],
    options: { scene: "visitors", seed: 14 },
  },
  {
    id: "moving-walkway",
    kind: "groups",
    name: ["A moving walkway", "動く歩道"],
    about: [
      "A belt that never ends, as in a walk-through tunnel. Some stand on the right, others walk past them.",
      "水中トンネルにあるような、終わりのない動く歩道です。右側に立つ人と、その横を歩く人がいます。",
    ],
    options: { scene: "belt", seed: 1 },
  },
  {
    id: "cheering-crowd",
    kind: "groups",
    name: ["A cheering crowd", "盛り上がる群衆"],
    about: [
      "Eighteen people who share eight looks. Scare them, and they step back with their arms up.",
      "8種類の見た目を共有する18人です。驚かせると、両腕を上げて後ずさりします。",
    ],
    options: { scene: "crowd", seed: 1 },
  },
  ...doing,
  ...clothes,
  {
    id: "child",
    kind: "wearing",
    name: ["Child", "子ども"],
    about: ["A child's face and proportions, not a small adult.", "小さくした大人ではなく、子どもの顔と体つきです。"],
    options: { scene: "person", pose: "stand", age: "child", seed: 4 },
  },
  {
    id: "old-person",
    kind: "wearing",
    name: ["Old person", "高齢者"],
    about: ["Lines in the face and grey hair.", "顔のしわと白髪があります。"],
    options: { scene: "person", pose: "stand", age: "elder", seed: 3 },
  },
  ...crews,
  {
    id: "swimmers",
    kind: "water",
    name: ["Swimmers", "泳ぐ人たち"],
    about: ["A snorkeller, a swimmer and somebody afloat in a ring.", "シュノーケリングをする人、泳ぐ人、浮き輪で浮かぶ人です。"],
    options: { scene: "swimmers", seed: 1 },
  },
  {
    id: "swimmer",
    kind: "water",
    name: ["Swimmer", "泳ぐ人"],
    about: ["Breaststroke with the head up, seen from the front.", "顔を上げた平泳ぎを、正面から見ています。"],
    options: { scene: "person", pose: "swim", outfit: "swimsuit", seed: 2 },
  },
  {
    id: "snorkeller",
    kind: "water",
    name: ["Snorkeller", "シュノーケリングをする人"],
    about: ["Floats face down with a mask, a snorkel and fins.", "マスク、シュノーケル、フィンを着けて、うつぶせに浮かびます。"],
    options: { scene: "person", pose: "snorkel", outfit: "wetsuit", seed: 7 },
  },
  {
    id: "treading-water",
    kind: "water",
    name: ["Treading water", "立ち泳ぎをする人"],
    about: ["Stays upright in deep water.", "深い水の中で、体を起こしたまま浮かびます。"],
    options: { scene: "person", pose: "tread", outfit: "shorts", seed: 3 },
  },
  {
    id: "scuba-diver",
    kind: "water",
    name: ["Scuba diver", "スキューバダイバー"],
    about: [
      "Tank, hoses that follow the head, fins that bend and a lamp. Frog kick, flutter kick or hovering.",
      "タンク、頭の動きに合わせて曲がるホース、しなるフィン、ライトを着けています。あおり足、バタ足、その場に浮く動きがあります。",
    ],
    options: { scene: "diver", seed: 1 },
  },
  {
    id: "keepers",
    kind: "beings",
    name: ["The Keepers, aliens", "宇宙人のキーパー"],
    about: [
      "Tall slow beings who glide, blink and hold out a hand. Their skin lights up when something comes near.",
      "背が高く、ゆっくり滑るように動く宇宙人です。まばたきをし、手を差し出します。何かが近づくと肌が光ります。",
    ],
    options: { scene: "keepers", seed: 4 },
  },
  {
    id: "waders",
    kind: "beings",
    name: ["The Waders, aliens", "浅瀬の民（宇宙人）"],
    about: [
      "Small amphibious people with feathered gills and a long tail. They squat, hold out webbed hands and swim.",
      "羽のようなえらと長い尾を持つ、小さな水陸両生の宇宙人です。しゃがみ、水かきのある手をのばし、泳ぎます。",
    ],
    options: { scene: "waders", seed: 3 },
  },
  {
    id: "robots",
    kind: "beings",
    name: ["Robots at work", "働くロボット"],
    about: ["Herons on three legs, a feeder on a rail and a floor polisher.", "三本足のサギ型ロボット、レールの上のえさやり係、床みがきロボットです。"],
    options: { scene: "robots", seed: 2 },
  },
  {
    id: "attendants",
    kind: "beings",
    name: ["Attendants, robots like people", "人の形の案内ロボット"],
    about: [
      "Tall, slim robots with a dark glass face. They stand by, show the way with a hand and walk a round.",
      "暗いガラスの顔をした、背の高い細身のロボットです。そばに立ち、手で案内し、歩いて見回ります。",
    ],
    options: { scene: "attendants", seed: 2 },
  },
];

/** The item an address names: its last part that is one. */
export const itemInPath = (path: string): Item | undefined =>
  path
    .split("/")
    .flatMap((part) => ITEMS.find(({ id }) => id === part) ?? [])
    .at(-1);

/** The items of a kind whose words hold every word of the search, in either language. */
export function matching(search: string, kind: Kind | "all"): Item[] {
  const asked = search
    .toLowerCase()
    .split(/[\s　]+/)
    .filter(Boolean);
  return ITEMS.filter((one) => {
    if (kind !== "all" && one.kind !== kind) return false;
    const text = [one.id, ...one.name, ...one.about, ...KIND_NAMES[one.kind]].join(" ").toLowerCase();
    return asked.every((word) => text.includes(word));
  });
}

export const KIND_NAMES: Record<Kind, Both> = {
  groups: ["Groups", "集まり"],
  doing: ["What they do", "しぐさ"],
  wearing: ["Who and what they wear", "人と服装"],
  crews: ["Crews", "乗組員"],
  water: ["In the water", "水の中"],
  beings: ["Aliens and robots", "宇宙人とロボット"],
};

/** The picture on the button of each kind. */
export const KIND_FACES: Record<Kind, string> = {
  groups: "visitors",
  doing: "pointing",
  wearing: "hoodie",
  crews: "thunder-uniform",
  water: "scuba-diver",
  beings: "keepers",
};
