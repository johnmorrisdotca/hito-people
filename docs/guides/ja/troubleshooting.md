---
title: 困ったときは
section: troubleshooting
order: 10
description: 人が動かない、暗い、タグが空のまま、スマートフォンで遅い、というときの対処法です。
---

## 人が動かない

毎フレーム、秒単位の時刻を渡して `update` を呼びます。`requestAnimationFrame` と `setAnimationLoop` の値はミリ秒なので、1000で割ってください。

`createPerson` の人は同じポーズのままで、呼吸をして少し揺れるだけです。自分で動く人にするには、群衆に加えるか、`createVisitors` を使います。

タグの中の人は、画面の外にあるとき、停止中のとき、そして視差効果を減らす設定にしている人の画面では止まっています。再生ボタンで動かせます。

## 人が暗い

人の形に光は付いていません。[はじめかた](getting-started.md#自分のシーンに加える)のように、空の光と太陽の光をシーンに加えてください。

## タグが空のまま

ブラウザーで動くコードで `@johnmorrisdotca/hito-people/element` を読み込んでください。問題が起きると `hito-error` イベントが発生し、`detail.error` に理由が入ります。WebGLが使えないときは、文章で表示します。

## 「Failed to resolve module specifier three」と出る

ブラウザーが three.js の場所を知らないためです。[CDNから使う](from-a-cdn.md)にあるインポートマップか、バンドラーを使ってください。

## スマートフォンで遅い

- `near` は数人だけにします。[群衆](api:CrowdOptions)では、`looks` で見た目の種類を減らします。
- レンダラーのピクセル比は2までにします。
- 人数を減らし、影を落とす光も減らします。

## 画面の端に人がいない

人は `areas` の中にとどまります。出入口や窓がその外にあるときは、輪郭を近くまで広げてください。
