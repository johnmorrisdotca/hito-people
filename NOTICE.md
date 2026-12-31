# Notice

The code of this package is under the MIT licence (see [LICENSE](LICENSE)).

## The figure

The shape in `data/mesh.json`, and so `src/body.data.ts`, is the base mesh of [MakeHuman](http://www.makehumancommunity.org/), which its makers released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) ([their explanation](https://static.makehumancommunity.org/oldsite/faq/what_changed_regarding_the_license_in_2020.html): targets, proxies and the base mesh are graphical assets, covered by CC0). The lighter version uses the same points with fewer triangles.

MakeHuman's skeleton and skin weights are **not** used. Their licence is not stated as clearly, so this package has joints and weights of its own, worked out from the shape by `scripts/make-body.ts`. The bones carry MakeHuman's usual names, so that other tools recognise them.

Clothes, hair, masks, snorkels, fins, swim rings, phones and diving gear are drawn by this package's own code. No photograph, texture or third-party garment is included, and nobody real is shown.

## What it uses

three.js (MIT) is a peer dependency that the caller installs. None of its code is copied into the package.
