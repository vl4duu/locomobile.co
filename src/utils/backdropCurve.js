import * as THREE from 'three';

// The model's backdrop is a flat floor and a flat wall joined by 23 flat strips, which show as bands and kinks.
// This replaces the strips with one smooth curve between the same edges. The floor and the wall stay as they are.

const SEGMENTS = 64;
const QUARTER_CIRCLE = 0.5523; // where a cubic Bezier's control points go to follow a quarter circle

// Vertices in the model, left and right side of the backdrop.
const FRONT = [84, 85];
const FLOOR_END = [86, 87];
const WALL_BOTTOM = [101, 103];
const WALL_TOP = [100, 102];

export function smoothBackdrop(mesh) {
  const old = mesh.geometry;
  const read = (name, i) => new THREE.Vector3().fromBufferAttribute(old.getAttribute(name), i);
  const positions = [];
  const normals = [];
  const indices = [];

  const addRow = (left, right, normal) => {
    positions.push(...left, ...right);
    normals.push(...normal, ...normal);
  };
  // Joins the last two rows.
  const addStrip = () => {
    const row = positions.length / 3 - 4;
    indices.push(row, row + 1, row + 2, row + 1, row + 3, row + 2);
  };
  const addQuad = (from, to) => {
    for (const row of [from, to]) addRow(...row.map((i) => read('position', i)), read('normal', row[0]));
    addStrip();
  };

  addQuad(FRONT, FLOOR_END);

  const [left, right] = [0, 1].map((side) => quarterCircle(
      ...[FRONT, FLOOR_END, WALL_BOTTOM, WALL_TOP].map((row) => read('position', row[side]))));
  const floorNormal = read('normal', FLOOR_END[0]);
  const wallNormal = read('normal', WALL_BOTTOM[0]);
  for (let i = 0; i <= SEGMENTS; i++) {
    const point = left.getPoint(i / SEGMENTS);
    // The shading turns with the height, not with the slope: the camera is so low that the start of the curve
    // is squeezed into a few pixels, and the true slope would show there as an edge.
    const height = THREE.MathUtils.inverseLerp(left.v0.y, left.v3.y, point.y);
    addRow(point, right.getPoint(i / SEGMENTS), floorNormal.clone().lerp(wallNormal, height).normalize());
    if (i > 0) addStrip();
  }

  addQuad(WALL_BOTTOM, WALL_TOP);

  mesh.geometry = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
      .setIndex(indices);
  old.dispose();
}

// Leaves along the floor and arrives along the wall.
function quarterCircle(front, floorEnd, wallBottom, wallTop) {
  const along = floorEnd.clone().sub(front).normalize();
  const up = wallTop.clone().sub(wallBottom).normalize();
  const radius = wallBottom.y - floorEnd.y;
  return new THREE.CubicBezierCurve3(
      floorEnd,
      floorEnd.clone().addScaledVector(along, radius * QUARTER_CIRCLE),
      wallBottom.clone().addScaledVector(up, -radius * QUARTER_CIRCLE),
      wallBottom);
}
