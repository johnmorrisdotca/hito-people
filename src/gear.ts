import { BoxGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import type { Material } from "three";
import type { Bones } from "./poses.ts";

/** Lets a scene add its own light to every material, such as water and ripples. It gets a material and gives back the one to use. */
export type Shade = <M extends Material>(material: M, about: { /** the same for materials that may share a shader */ key: string }) => M;

const shaded = (mesh: Mesh) => {
  mesh.castShadow = true;
  return mesh;
};

/** A mask, a snorkel and a pair of fins, hung on the bones of a figure one unit tall. */
export function addSnorkelGear(bones: Bones, colour: string, shade: Shade) {
  const rubber = shade(new MeshStandardMaterial({ color: colour, roughness: 0.4, side: DoubleSide }), { key: "hito-gear" });
  const black = shade(new MeshStandardMaterial({ color: "#15181c", roughness: 0.35 }), { key: "hito-gear" });
  for (const foot of [bones["foot.L"], bones["foot.R"]]) {
    const blade = new PlaneGeometry(0.075, 0.3, 4, 8);
    const points = blade.getAttribute("position");
    for (let i = 0; i < points.count; i++) {
      const down = points.getY(i) / 0.3 + 0.5;
      points.setX(i, points.getX(i) * (0.65 + down * 0.75));
      points.setZ(i, -Math.abs(points.getX(i)) * 0.12);
    }
    blade.computeVertexNormals();
    const fin = shaded(new Mesh(blade, rubber));
    fin.rotation.x = Math.PI / 2;
    fin.position.set(0, -0.03, 0.16);
    foot.add(fin);
  }
  const mask = shaded(new Mesh(new TorusGeometry(0.037, 0.009, 8, 24).scale(1.15, 0.72, 1.2), black));
  mask.position.set(0, 0.044, 0.064);
  const bend = [[0, -0.017, 0.073], [0.035, -0.019, 0.058], [0.052, 0.011, 0.028], [0.052, 0.101, -0.022], [0.05, 0.181, -0.062]].map(([x, y, z]) => new Vector3(x, y, z));
  bones.head.add(mask, shaded(new Mesh(new TubeGeometry(new CatmullRomCurve3(bend), 20, 0.0075, 8), rubber)));
}

/** A striped swim ring round the chest of a figure one unit tall. */
export function swimRing(colour: string, shade: Shade): Mesh {
  // Points are not shared between the triangles, so that the stripes meet in a clean line.
  const shape = new TorusGeometry(0.26, 0.085, 20, 48).rotateX(Math.PI / 2).toNonIndexed();
  const points = shape.getAttribute("position");
  const [band, white] = [new Color(colour), new Color(0.95, 0.95, 0.95)];
  const paint: number[] = [];
  for (let i = 0; i < points.count; i += 3) {
    let [x, z] = [0, 0];
    for (let corner = i; corner < i + 3; corner++) {
      x += points.getX(corner);
      z += points.getZ(corner);
    }
    const stripe = Math.sin(Math.atan2(z, x) * 6) >= 0 ? white : band;
    for (let corner = 0; corner < 3; corner++) paint.push(stripe.r, stripe.g, stripe.b);
  }
  shape.setAttribute("color", new Float32BufferAttribute(paint, 3));
  const ring = shaded(new Mesh(shape, shade(new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.6 }), { key: "hito-ring" })));
  ring.position.y = 0.72;
  return ring;
}

/** A phone held up in the right hand, its screen lit. `height` is the figure's, in metres, so that the phone keeps its real size. */
export function addPhone(bones: Bones, height: number) {
  const phone = new Group();
  const screen = new Mesh(new PlaneGeometry(0.068, 0.14), new MeshBasicMaterial({ color: new Color(0.35, 0.62, 0.85) }));
  screen.position.z = -0.0052;
  screen.rotation.y = Math.PI;
  phone.add(shaded(new Mesh(new BoxGeometry(0.075, 0.15, 0.009), new MeshStandardMaterial({ color: "#15171b", roughness: 0.4 }))), screen);
  phone.scale.setScalar(1 / height);
  phone.position.set(0, -0.055, 0.02);
  phone.rotation.set(1.2, 0, 1.57);
  bones["wrist.R"].add(phone);
}
