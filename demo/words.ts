// Every word of the page's own, in both languages. The build writes the English into the page and the page switches it.
export const SITE = "https://johnmorrisdotca.github.io/hito-people/";
export const REPO = "https://github.com/johnmorrisdotca/hito-people";

export const TEXTS = {
  name: "Hito People",
  what: "moving 3D people for three.js",
  description:
    "Visitors, crowds, crews, swimmers and scuba divers who walk, look, point, talk and live, drawn in code, for your three.js scene or as one tag in your page.",
};

export const WORDS = {
  en: {
    pitch: "Moving 3D people for three.js: visitors, crowds, crews, swimmers and scuba divers.",
    name: "“人” (hito) is Japanese for a person.",
    nameLink: "About the name",
    choose: "Choose people",
    kind: "Kind",
    all: "All",
    find: "Search the people",
    searchExample: "e.g. walking, hoodie, diver",
    count: "{shown} of {total}",
    none: "Nobody matches.",
    clear: "Clear",
    turnHint: "Drag to look round. Pinch or scroll to zoom.",
    sources: "Where the people come from",
    play: "Play",
    pause: "Pause",
    others: "Other people",
    scare: "Scare them",
    save: "Save picture",
    pose: "Does",
    outfit: "Wears",
    clothes: "Clothes",
    age: "Age",
    any: "Any",
    details: "Details",
    does: "Does",
    wears: "Wears",
    job: "Job",
    seed: "Seed",
    madeWith: "Made with",
    from: "Import",
    code: "Use it in three.js",
    copy: "Copy",
    sourcesTab: "Sources",
    sourcesLede: "What the people are made from. Nobody real is shown.",
    guides: "Guides",
    useLede: "Put them in your own page.",
    notice: "Notice and licence",
  },
  ja: {
    pitch: "three.jsで動く3Dの人たち。来館者、群衆、乗組員、泳ぐ人、スキューバダイバーがいます。",
    name: "「人」（ひと）は、人間のことです。",
    nameLink: "名前について",
    choose: "人を選ぶ",
    kind: "種類",
    all: "すべて",
    find: "人を検索",
    searchExample: "例：歩く、パーカー、ダイバー",
    count: "{total}件中{shown}件",
    none: "条件に合う人はいません。",
    clear: "クリア",
    turnHint: "ドラッグで周りから見られます。ピンチやスクロールで拡大・縮小できます。",
    sources: "人の作り方と出典",
    play: "動かす",
    pause: "止める",
    others: "別の人たち",
    scare: "驚かせる",
    save: "画像を保存",
    pose: "しぐさ",
    outfit: "服装",
    clothes: "普段着",
    age: "年齢",
    any: "おまかせ",
    details: "詳しい情報",
    does: "しぐさ",
    wears: "服装",
    job: "担当",
    seed: "シード",
    madeWith: "使う関数",
    from: "読み込み元",
    code: "three.jsで使う",
    copy: "コピー",
    sourcesTab: "出典",
    sourcesLede: "人の形のもとになったものです。実在の人物ではありません。",
    guides: "ガイド",
    useLede: "自分のページに置けます。",
    notice: "出典とライセンス",
  },
};

export type Language = keyof typeof WORDS;
export type Word = keyof (typeof WORDS)["en"];

export const CREDITS = {
  en: "Body shape: MakeHuman's base mesh, CC0. Everything else was drawn in code for this package.",
  ja: "体の形は MakeHuman のベースメッシュ（CC0）です。それ以外は、このパッケージのためにコードで描いたものです。",
};

/** The cards of the tab Sources. */
export const SOURCES: readonly { title: readonly [string, string]; text: readonly [string, string] }[] = [
  {
    title: ["The body", "体"],
    text: [
      "MakeHuman's base mesh, which its makers put in the public domain (CC0). Its skeleton, clothes and hair are not used.",
      "MakeHuman のベースメッシュです。作者がパブリックドメイン（CC0）で公開しています。MakeHuman の骨格、服、髪は使っていません。",
    ],
  },
  {
    title: ["Bones and movement", "骨と動き"],
    text: [
      "The package's own skeleton, and movement calculated in code. No motion capture.",
      "骨格はこのパッケージ独自のもので、動きはコードで計算しています。モーションキャプチャは使っていません。",
    ],
  },
  {
    title: ["Faces, hair and clothes", "顔、髪、服"],
    text: [
      "Drawn in code. A seed picks the face, the haircut and the clothes, so nobody shown is a real person.",
      "コードで描いています。顔、髪型、服はシードから決まるので、実在の人に似せたものではありません。",
    ],
  },
  {
    title: ["Uniforms, aliens and robots", "制服、宇宙人、ロボット"],
    text: ["Designs made for this package, with no makers' marks.", "このパッケージのためのデザインです。企業のロゴはありません。"],
  },
];
