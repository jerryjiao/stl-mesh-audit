const QUANT_SCALE = 1e5;
const AREA_EPSILON = 1e-10;
const PLA_DENSITY_G_CM3 = 1.24;

function quantKey(x, y, z) {
  return `${Math.round(x * QUANT_SCALE)},${Math.round(y * QUANT_SCALE)},${Math.round(z * QUANT_SCALE)}`;
}

export function diagnoseMesh(positions) {
  const triangleCount = positions.length / 9;
  const vertexIds = new Map();
  const undirectedCounts = new Map();
  const directedCounts = new Map();
  let nextVertexId = 0;
  let degenerateTriangles = 0;
  let signedVolumeSix = 0;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  const intern = (x, y, z) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
    const key = quantKey(x, y, z);
    const existing = vertexIds.get(key);
    if (existing !== undefined) return existing;
    const id = nextVertexId;
    nextVertexId += 1;
    vertexIds.set(key, id);
    return id;
  };

  const addEdge = (a, b) => {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    const uKey = `${lo}:${hi}`;
    undirectedCounts.set(uKey, (undirectedCounts.get(uKey) ?? 0) + 1);
    const dKey = `${a}>${b}`;
    directedCounts.set(dKey, (directedCounts.get(dKey) ?? 0) + 1);
  };

  for (let t = 0; t < triangleCount; t += 1) {
    const p = t * 9;
    const ax = positions[p];
    const ay = positions[p + 1];
    const az = positions[p + 2];
    const bx = positions[p + 3];
    const by = positions[p + 4];
    const bz = positions[p + 5];
    const cx = positions[p + 6];
    const cy = positions[p + 7];
    const cz = positions[p + 8];

    const v0 = intern(ax, ay, az);
    const v1 = intern(bx, by, bz);
    const v2 = intern(cx, cy, cz);

    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const crx = uy * vz - uz * vy;
    const cry = uz * vx - ux * vz;
    const crz = ux * vy - uy * vx;
    const twiceArea = Math.hypot(crx, cry, crz);

    if (v0 === v1 || v1 === v2 || v2 === v0 || twiceArea <= AREA_EPSILON) {
      degenerateTriangles += 1;
    } else {
      addEdge(v0, v1);
      addEdge(v1, v2);
      addEdge(v2, v0);
    }

    signedVolumeSix += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }

  let openEdges = 0;
  let nonManifoldEdges = 0;
  for (const count of undirectedCounts.values()) {
    if (count === 1) openEdges += 1;
    else if (count > 2) nonManifoldEdges += 1;
  }

  let flippedHalfEdges = 0;
  for (const count of directedCounts.values()) {
    if (count > 1) flippedHalfEdges += count - 1;
  }

  const signedVolumeMm3 = signedVolumeSix / 6;
  const solidVolumeCm3 = Math.abs(signedVolumeMm3) / 1000;
  const solidPlaMassG = solidVolumeCm3 * PLA_DENSITY_G_CM3;
  const boundsMm =
    triangleCount > 0
      ? {
          x: Number((maxX - minX).toFixed(3)),
          y: Number((maxY - minY).toFixed(3)),
          z: Number((maxZ - minZ).toFixed(3)),
        }
      : {x: 0, y: 0, z: 0};

  const watertight =
    triangleCount > 0 &&
    openEdges === 0 &&
    nonManifoldEdges === 0 &&
    flippedHalfEdges === 0 &&
    degenerateTriangles === 0 &&
    signedVolumeMm3 > 0;

  return {
    triangleCount,
    uniqueVertices: nextVertexId,
    boundsMm,
    openEdges,
    nonManifoldEdges,
    flippedHalfEdges,
    degenerateTriangles,
    signedVolumeMm3: Number(signedVolumeMm3.toFixed(3)),
    invertedShell: signedVolumeMm3 < 0,
    solidVolumeCm3: Number(solidVolumeCm3.toFixed(3)),
    solidPlaMassG: Number(solidPlaMassG.toFixed(2)),
    watertight,
  };
}

export function buildCubePositions(sizeMm = 20, {missingCap = false, addFin = false, invert = false} = {}) {
  const s = sizeMm;
  const v = [
    [0, 0, 0],
    [s, 0, 0],
    [s, s, 0],
    [0, s, 0],
    [0, 0, s],
    [s, 0, s],
    [s, s, s],
    [0, s, s],
  ];
  const faces = [
    [0, 2, 1],
    [0, 3, 2],
    [4, 5, 6],
    [4, 6, 7],
    [0, 1, 5],
    [0, 5, 4],
    [2, 3, 7],
    [2, 7, 6],
    [1, 2, 6],
    [1, 6, 5],
    [0, 4, 7],
    [0, 7, 3],
  ];
  const kept = missingCap ? faces.slice(0, 10) : faces.slice();
  if (addFin) {
    kept.push([0, 1, 7]);
  }
  const out = [];
  for (const [a, b, c] of kept) {
    const p0 = v[a];
    const p1 = invert ? v[c] : v[b];
    const p2 = invert ? v[b] : v[c];
    out.push(...p0, ...p1, ...p2);
  }
  return new Float32Array(out);
}
