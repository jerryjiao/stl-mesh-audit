import {performance} from 'node:perf_hooks';
import {buildCubePositions} from './diagnose.mjs';
import {serializeAsciiStl, serializeBinaryStl} from './stl.mjs';
import {serialize3mfZip} from './threemf.mjs';

function buildGridSphere(segU, segV, radius = 25) {
  const out = [];
  const pt = (u, v) => {
    const theta = (u / segU) * Math.PI * 2;
    const phi = (v / segV) * Math.PI;
    return [
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.sin(phi) * Math.sin(theta),
      radius * Math.cos(phi),
    ];
  };
  for (let v = 0; v < segV; v += 1) {
    for (let u = 0; u < segU; u += 1) {
      const p00 = pt(u, v);
      const p10 = pt(u + 1, v);
      const p01 = pt(u, v + 1);
      const p11 = pt(u + 1, v + 1);
      if (v > 0) out.push(...p00, ...p01, ...p10);
      if (v < segV - 1) out.push(...p10, ...p01, ...p11);
    }
  }
  return new Float32Array(out);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function runFormatBenchmark() {
  const cases = [
    {label: '12-tri cube', positions: buildCubePositions(20)},
    {label: '1,000-tri shell', positions: buildGridSphere(25, 21)},
    {label: '10,000-tri bracket', positions: buildGridSphere(100, 51)},
    {label: '20,000-tri enclosure', positions: buildGridSphere(100, 101)},
    {label: '100,000-tri housing', positions: buildGridSphere(250, 201)},
  ];

  return cases.map(({label, positions}) => {
    const triangles = positions.length / 9;
    const t0 = performance.now();
    const binBuf = serializeBinaryStl(positions);
    const binMs = performance.now() - t0;

    const asciiBuf = serializeAsciiStl(positions);

    const t1 = performance.now();
    const mfBuf = serialize3mfZip(positions);
    const mfMs = performance.now() - t1;

    const deltaPct = ((mfBuf.length - binBuf.length) / binBuf.length) * 100;
    return {
      label,
      triangles,
      binaryStlBytes: binBuf.length,
      binaryStl: formatBytes(binBuf.length),
      asciiStlBytes: asciiBuf.length,
      asciiStl: formatBytes(asciiBuf.length),
      threeMfBytes: mfBuf.length,
      threeMf: formatBytes(mfBuf.length),
      bytesPerTri3mf: Number((mfBuf.length / triangles).toFixed(1)),
      deltaVsBinaryPct: Number(deltaPct.toFixed(1)),
      binaryWriteMs: Number(binMs.toFixed(1)),
      threeMfWriteMs: Number(mfMs.toFixed(1)),
    };
  });
}
