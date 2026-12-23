import { Object3D, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { AIM, archery, ARROW_LONG, reachFor } from '../src/client/scene/archery';
import { PERSON } from '../src/client/scene/skeletons';

const build = { ...PERSON, shoulder: 8.6 };
const moments = Array.from({ length: 201 }, (_, i) => i / 200);

test('the drawing hand never jumps between one shot and the next', () => {
  for (const ease of [0, 0.5, 1]) {
    const hands = moments.map((r) => archery(build, r, ease).hand);
    hands.slice(1).forEach((hand, i) => expect(hand.distanceTo(hands[i]!)).toBeLessThan(3));
  }
});

test('an arrow is taken from the quiver and is on the string when the next shot is due', () => {
  expect(archery(build, 0.2, 1).arrow).toBeNull();
  const taking = archery(build, 0.37, 1);
  expect(taking.hand.y).toBeGreaterThan(build.back);
  expect(taking.hand.x).toBeLessThan(-5);
  const held = archery(build, 1, 1);
  expect(held.arrow!.angleTo(AIM)).toBeLessThan(0.01);
  // Its point sticks out past the hand that holds the bow.
  expect(ARROW_LONG).toBeGreaterThan(held.string);
});

test('an arm bends so that its hand comes to the place asked for', () => {
  const [upper, lower, end] = [new Object3D(), new Object3D(), new Object3D()];
  upper.add(lower.add(end));
  lower.position.y = -build.arm;
  end.position.y = -build.fore;
  for (const r of moments) {
    const { hand, elbow } = archery(build, r, 1);
    const reach = hand.clone().setLength(Math.min(hand.length(), (build.arm + build.fore) * 0.995));
    reachFor(upper, lower, build, new Vector3(), hand, elbow, 1);
    upper.updateMatrixWorld(true);
    expect(end.getWorldPosition(new Vector3()).distanceTo(reach)).toBeLessThan(0.01);
  }
});
