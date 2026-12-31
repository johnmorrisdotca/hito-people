export type Language = "en" | "ja";

const WORDS = {
  title: ["What they do", "していること"],
  visitors: ["Visitors in a hall", "館内の来館者"],
  belt: ["A moving walkway", "動く歩道"],
  crowd: ["A cheering crowd", "盛り上がる群衆"],
  person: ["One person", "ひとり"],
  swimmers: ["Swimmers", "泳ぐ人たち"],
  diver: ["A scuba diver", "スキューバダイバー"],
  keepers: ["The Keepers", "守り手"],
  robots: ["Robots at work", "働くロボット"],
  pose: ["Pose", "ポーズ"],
  outfit: ["Clothes", "服装"],
  pause: ["Pause", "止める"],
  play: ["Play", "動かす"],
  others: ["Other people", "別の人たち"],
  scare: ["Scare them", "驚かせる"],
  use: ["Put it in your page", "ページに置く"],
  turn: ["Drag to look round.", "ドラッグすると、見る向きが変わります。"],
} as const satisfies Record<string, readonly [string, string]>;
export type Word = keyof typeof WORDS;
export const say = (language: Language, word: Word): string => WORDS[word][language === "ja" ? 1 : 0];
