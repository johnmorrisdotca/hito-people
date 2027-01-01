// Every list of choices, with its names in English and Japanese. Nothing here needs three.js, so that the element, the embed page and a form of your own can read them.

/**
 * Everything a figure can do. English and Japanese names are in `POSE_NAMES`. For `sit`, `recline`, `ride` and `lie` 0 is the height of the seat.
 * `lean` rests the forearms on a railing whose top is 0.63 of the figure's height above the ground and 0.16 of it in front.
 *
 * @example
 * ```ts
 * import { POSES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(POSES.join(", "));
 * ```
 */
export const POSES = [
  "stand",
  "watch",
  "point",
  "phone",
  "cheer",
  "touch",
  "walk",
  "palm",
  "wrist",
  "lean",
  "sit",
  "recline",
  "ride",
  "lie",
  "swim",
  "snorkel",
  "tread",
] as const;
/**
 * One of the names in `POSES`.
 *
 * @example
 * ```ts
 * import { type Pose, POSE_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * const pose: Pose = "lean";
 * console.log(POSE_NAMES[pose][0]);
 * ```
 */
export type Pose = (typeof POSES)[number];

/**
 * The name of every pose, in English and Japanese.
 *
 * @example
 * ```ts
 * import { POSE_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(POSE_NAMES.lean[1]);
 * ```
 */
export const POSE_NAMES: Record<Pose, readonly [english: string, japanese: string]> = {
  stand: ["Standing", "立つ"],
  watch: ["Watching", "眺める"],
  point: ["Pointing", "指をさす"],
  phone: ["Filming with a phone", "スマホで撮る"],
  cheer: ["Cheering", "盛り上がる"],
  touch: ["Touching a wall", "壁に触れる"],
  walk: ["Walking", "歩く"],
  palm: ["Holding something out", "手のひらに載せる"],
  wrist: ["Looking at a watch", "腕時計を見る"],
  lean: ["Leaning on a railing", "手すりにもたれる"],
  sit: ["Sitting", "座る"],
  recline: ["Leaning back in a seat", "席でくつろぐ"],
  ride: ["Sitting in a car", "車の座席に座る"],
  lie: ["Lying on a lounger", "寝椅子に寝そべる"],
  swim: ["Swimming", "泳ぐ"],
  snorkel: ["Snorkelling", "シュノーケリング"],
  tread: ["Treading water", "立ち泳ぎ"],
};

/**
 * What a figure wears. `silhouette` is for people seen dark against a bright window: only their outline counts.
 *
 * @example
 * ```ts
 * import { OUTFITS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(OUTFITS.join(", "));
 * ```
 */
export const OUTFITS = ["everyday", "shorts", "swimsuit", "wetsuit", "uniform", "silhouette"] as const;
/**
 * One of the names in `OUTFITS`.
 *
 * @example
 * ```ts
 * import { type Outfit, OUTFIT_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * const outfit: Outfit = "wetsuit";
 * console.log(OUTFIT_NAMES[outfit][0]);
 * ```
 */
export type Outfit = (typeof OUTFITS)[number];

/**
 * The name of every outfit, in English and Japanese.
 *
 * @example
 * ```ts
 * import { OUTFIT_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(OUTFIT_NAMES.wetsuit[1]);
 * ```
 */
export const OUTFIT_NAMES: Record<Outfit, readonly [english: string, japanese: string]> = {
  everyday: ["Everyday clothes", "普段着"],
  shorts: ["Swim shorts", "海水パンツ"],
  swimsuit: ["Swimsuit", "水着"],
  wetsuit: ["Wetsuit", "ウェットスーツ"],
  uniform: ["Uniform", "制服"],
  silhouette: ["Silhouette", "シルエット"],
};

/**
 * The everyday clothes.
 *
 * @example
 * ```ts
 * import { CLOTHES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(CLOTHES.join(", "));
 * ```
 */
export const CLOTHES = ["tshirt", "striped", "polo", "shirt", "sweater", "hoodie", "jacket", "blazer", "coat", "vest", "dress", "skirt", "dungarees"] as const;
/**
 * One of the names in `CLOTHES`.
 *
 * @example
 * ```ts
 * import { type Clothes, CLOTHES_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * const clothes: Clothes = "hoodie";
 * console.log(CLOTHES_NAMES[clothes][0]);
 * ```
 */
export type Clothes = (typeof CLOTHES)[number];

/**
 * The name of every piece of clothing, in English and Japanese.
 *
 * @example
 * ```ts
 * import { CLOTHES_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(CLOTHES_NAMES.hoodie[1]);
 * ```
 */
export const CLOTHES_NAMES: Record<Clothes, readonly [english: string, japanese: string]> = {
  tshirt: ["T-shirt", "Tシャツ"],
  striped: ["Striped shirt", "ボーダーシャツ"],
  polo: ["Polo shirt", "ポロシャツ"],
  shirt: ["Shirt with a collar", "襟付きシャツ"],
  sweater: ["Sweater", "セーター"],
  hoodie: ["Hoodie", "パーカー"],
  jacket: ["Open jacket", "ジャケット"],
  blazer: ["Blazer", "ブレザー"],
  coat: ["Coat", "コート"],
  vest: ["Padded vest", "ダウンベスト"],
  dress: ["Dress", "ワンピース"],
  skirt: ["Top and skirt", "スカート"],
  dungarees: ["Dungarees", "オーバーオール"],
};

/**
 * How old somebody looks.
 *
 * @example
 * ```ts
 * import { AGES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(AGES.join(", "));
 * ```
 */
export const AGES = ["child", "adult", "elder"] as const;
/**
 * One of the names in `AGES`.
 *
 * @example
 * ```ts
 * import { type Age, AGE_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * const age: Age = "elder";
 * console.log(AGE_NAMES[age][0]);
 * ```
 */
export type Age = (typeof AGES)[number];

/**
 * Designs of our own: three for the crews of starships, and two for a cruise ship.
 *
 * @example
 * ```ts
 * import { UNIFORMS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(UNIFORMS.join(", "));
 * ```
 */
export const UNIFORMS = ["garden", "thunder", "harbour", "officer", "deck"] as const;
/**
 * One of the names in `UNIFORMS`.
 *
 * @example
 * ```ts
 * import { type Uniform, UNIFORM_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * const uniform: Uniform = "officer";
 * console.log(UNIFORM_NAMES[uniform][0]);
 * ```
 */
export type Uniform = (typeof UNIFORMS)[number];

/**
 * The name of every uniform, in English and Japanese.
 *
 * @example
 * ```ts
 * import { UNIFORM_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(UNIFORM_NAMES.officer[1]);
 * ```
 */
export const UNIFORM_NAMES: Record<Uniform, readonly [english: string, japanese: string]> = {
  garden: ["Wrapped jacket", "作務衣風の上着"],
  thunder: ["Jacket with a bolt", "稲妻の上着"],
  harbour: ["Tunic with waves", "青海波の上衣"],
  officer: ["Ship's officer in white", "船の士官（白服）"],
  deck: ["Deck crew", "甲板員"],
};

/**
 * What the wearer of a uniform does. It gives the uniform its second colour.
 *
 * @example
 * ```ts
 * import { JOBS } from "@johnmorrisdotca/hito-people";
 *
 * console.log(JOBS.join(", "));
 * ```
 */
export const JOBS = ["pilot", "engineer", "gardener", "medic", "host"] as const;
/**
 * One of the names in `JOBS`.
 *
 * @example
 * ```ts
 * import { type Job, JOB_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * const job: Job = "medic";
 * console.log(JOB_NAMES[job][0]);
 * ```
 */
export type Job = (typeof JOBS)[number];

/**
 * The name of every job, in English and Japanese.
 *
 * @example
 * ```ts
 * import { JOB_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(JOB_NAMES.medic[1]);
 * ```
 */
export const JOB_NAMES: Record<Job, readonly [english: string, japanese: string]> = {
  pilot: ["Pilot", "操縦士"],
  engineer: ["Engineer", "技師"],
  gardener: ["Gardener", "庭師"],
  medic: ["Medic", "医師"],
  host: ["Host", "案内係"],
};

/**
 * The ways a diver kicks.
 *
 * @example
 * ```ts
 * import { STROKES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(STROKES.join(", "));
 * ```
 */
export const STROKES = ["flutter", "frog", "hover"] as const;
/**
 * One of the names in `STROKES`.
 *
 * @example
 * ```ts
 * import { type Stroke, STROKE_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * const stroke: Stroke = "frog";
 * console.log(STROKE_NAMES[stroke][0]);
 * ```
 */
export type Stroke = (typeof STROKES)[number];

/**
 * The name of every stroke, in English and Japanese.
 *
 * @example
 * ```ts
 * import { STROKE_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(STROKE_NAMES.frog[1]);
 * ```
 */
export const STROKE_NAMES: Record<Stroke, readonly [english: string, japanese: string]> = {
  flutter: ["Flutter kick", "バタ足"],
  frog: ["Frog kick", "あおり足"],
  hover: ["Hovering", "その場に浮く"],
};

/**
 * The name of every age, in English and Japanese.
 *
 * @example
 * ```ts
 * import { AGE_NAMES } from "@johnmorrisdotca/hito-people";
 *
 * console.log(AGE_NAMES.elder[1]);
 * ```
 */
export const AGE_NAMES: Record<Age, readonly [english: string, japanese: string]> = {
  child: ["Child", "子ども"],
  adult: ["Adult", "大人"],
  elder: ["Old person", "高齢者"],
};

/**
 * What `<hito-people>` can show.
 *
 * @example
 * ```ts
 * import { SCENES } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(SCENES.join(", "));
 * ```
 */
export const SCENES = ["visitors", "belt", "crowd", "person", "swimmers", "diver", "keepers", "waders", "robots", "attendants"] as const;
/**
 * One of the scenes in `SCENES`.
 *
 * @example
 * ```ts
 * import { SCENE_NAMES, type SceneName } from "@johnmorrisdotca/hito-people/embed";
 *
 * const scene: SceneName = "crowd";
 * console.log(SCENE_NAMES[scene][0]);
 * ```
 */
export type SceneName = (typeof SCENES)[number];

/**
 * The name of every scene, in English and Japanese.
 *
 * @example
 * ```ts
 * import { SCENE_NAMES } from "@johnmorrisdotca/hito-people/embed";
 *
 * console.log(SCENE_NAMES.belt[0]);
 * ```
 */
export const SCENE_NAMES: Record<SceneName, readonly [english: string, japanese: string]> = {
  visitors: ["Visitors in a hall", "館内の来館者"],
  belt: ["A moving walkway", "動く歩道"],
  crowd: ["A cheering crowd", "盛り上がる群衆"],
  person: ["One person", "ひとり"],
  swimmers: ["Swimmers", "泳ぐ人たち"],
  diver: ["A scuba diver", "スキューバダイバー"],
  keepers: ["The Keepers, aliens", "宇宙人のキーパー"],
  waders: ["The Waders, aliens", "浅瀬の民（宇宙人）"],
  robots: ["Robots at work", "働くロボット"],
  attendants: ["Attendants, robots like people", "人の形の案内ロボット"],
};

/** What is behind the people in `<hito-people>`: a plain room or water, or nothing, so that your page shows through. */
export const BACKGROUNDS = ["room", "none"] as const;
export type Background = (typeof BACKGROUNDS)[number];
