import { turnBetween } from "./feet.ts";
import { type Gesture, RAISED } from "./gestures.ts";
import { hipRoom, SIDES } from "./limbs.ts";
import { pick, type Random } from "./random.ts";
import { footing, friendOf, type Party, type Someone, TICK } from "./visitor.ts";

const { sin, atan2, hypot, min, max, abs } = Math;

const RESTS = ["hang", "crossed", "behind", "pockets", "chin", "hips", "hang"] as const;
const CHILD_RESTS = ["hang", "hang", "behind", "hips"] as const;
/** How many seconds arms stay up. */
const HELD: Partial<Record<Gesture, readonly [least: number, more: number]>> = {
  film: [3, 2.5],
  touch: [2, 2],
  hair: [1.4, 1],
  cheer: [2.5, 3.5],
  clap: [2, 2],
  chin: [2, 2.5],
  text: [2.5, 2.5],
};

/** Picks the next thing to do for somebody who stands. Arms that were up come down first, and friends don't do the same. */
function choose(party: Party, one: Someone, friend: Someone | undefined, random: Random) {
  const rested = !RAISED.has(one.gesture);
  // after one quiet spell something happens
  const chance = random() * (one.quiet ? 0.66 : 1);
  one.quiet = false;
  const start = (gesture: Gesture, look: Someone["look"] = "eye") => {
    const [least, more] = HELD[gesture] ?? [2, 3];
    one.gestureTo(gesture);
    one.look = look;
    one.until = least + random() * more;
  };
  const others = (gesture: Gesture) => party.members.some((member) => member !== one && member.gesture === gesture);
  const point = () => {
    start("point");
    one.until = party.pointing = 2 + random() * 1.8;
    party.eye.left = max(party.eye.left, one.until);
    // the others look where the finger goes
    for (const member of party.members) if (member !== one) member.until = min(member.until, 0.25 + random() * 0.5);
  };
  if (party.pointing > 0 && !HELD[one.gesture]) {
    one.look = "eye";
    one.until = party.pointing;
  } else if (rested && one.fond && random() < 0.4 && !others(one.fond)) {
    if (one.fond === "point") point();
    else start(one.fond);
  } else if (rested && chance < 0.18 && !one.parent) point();
  else if (rested && chance < 0.28 && !one.child && !others("film")) start("film");
  else if (rested && chance < 0.34) start("hair");
  else if (rested && chance < 0.4 && !one.child) start("text", "phone");
  else if (chance < 0.66 && friend) {
    start("talk", "friend");
    if (!RAISED.has(friend.gesture)) {
      friend.look = "friend";
      friend.until = max(friend.until, one.until * 0.8);
    }
  } else {
    const free = (one.child ? CHILD_RESTS : RESTS).filter(
      (gesture) => gesture === "hang" || (gesture !== one.gesture && (rested || gesture !== "chin") && !others(gesture)),
    );
    start(pick(free, random));
    one.quiet = true;
  }
}

/** @internal What somebody does with their hands, eyes and weight for one tick. */
export function behave(party: Party, one: Someone, speed: number, random: Random, seconds: number) {
  one.until -= TICK;
  one.changed = min(1, one.changed + TICK / 0.75);
  const walking = speed > 0.3;
  const friend = friendOf(party, one);
  if (walking) {
    if (one.gesture !== "hang" && one.gesture !== "pockets") one.gestureTo("hang");
    if (one.until <= 0) {
      one.until = 1.5 + random() * 3;
      one.look = random() < 0.5 ? "eye" : friend && random() < 0.4 ? "friend" : "ahead";
    }
  } else if (one.until <= 0) choose(party, one, friend, random);
  // Eyes: a quick turn that settles, like a real glance.
  let [yaw, pitch] = [0, 0.04];
  const gaze = (x: number, y: number, z: number) => {
    yaw = turnBetween(one.heading, atan2(x - one.x, z - one.z));
    pitch = -atan2(y - one.tall * 0.93, max(0.5, hypot(x - one.x, z - one.z)));
  };
  if (one.look === "eye") gaze(party.eye.x, party.eye.y, party.eye.z);
  else if (one.look === "friend" && friend) {
    gaze(friend.x, friend.tall * 0.93, friend.z);
    pitch += 0.05 * sin(seconds * 5 + one.phase) * (sin(seconds * 0.9 + one.phase) > 0.2 ? 1 : 0);
  } else if (one.look === "phone") pitch = 0.55;
  yaw = abs(yaw) > 2 ? 0 : max(-1.25, min(1.25, yaw));
  pitch = max(-0.75, min(0.6, pitch));
  // the eyes are there first, and the head follows
  one.wantYaw = yaw;
  one.wantPitch = pitch;
  one.yawSpeed += ((yaw - one.yaw) * 34 - one.yawSpeed * 11) * TICK;
  one.pitchSpeed += ((pitch - one.pitch) * 34 - one.pitchSpeed * 11) * TICK;
  one.yaw += one.yawSpeed * TICK;
  one.pitch += one.pitchSpeed * TICK;

  // Weight: over the standing foot while walking, resting on one leg while standing.
  one.leanLeft -= TICK;
  if (one.leanLeft <= 0) {
    one.lean = one.lean > 0 ? -0.6 - random() * 0.4 : 0.6 + random() * 0.4;
    one.leanLeft = 4 + random() * 8;
  }
  const lifted = one.feet.L.part < 1 ? -1 : one.feet.R.part < 1 ? 1 : 0;
  const over = walking || lifted ? lifted * 0.014 : one.lean * 0.024;
  one.sway += (over - one.sway) * min(1, TICK * (walking ? 7 : 2.2));
  // The hips ride as high as the legs allow.
  let high = -0.006;
  for (const side of SIDES) high = min(high, hipRoom(side, footing(one, side), one.sway));
  if (one.dances && !walking) {
    high -= 0.026 * abs(sin(seconds * 3.3 + one.phase * 0.1));
    one.sway += (0.016 * sin(seconds * 3.3 + one.phase * 0.1) - one.sway) * 0.2;
  }
  one.hip += (max(-0.07, high) - one.hip) * min(1, TICK * 16);
}
