#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {runFormatBenchmark} from '../src/benchmark.mjs';
import {buildCubePositions, diagnoseMesh} from '../src/diagnose.mjs';
import {parseStl, serializeBinaryStl} from '../src/stl.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const strict = args.includes('--strict');
const runDemo = args.includes('--demo');
const runBench = args.includes('--bench');
const filePath = args.find((arg) => !arg.startsWith('-'));

if (!runDemo && !runBench && !filePath) {
  console.log('Usage: stl-audit <file.stl> [--json] [--strict] | stl-audit --demo [--json] | stl-audit --bench [--json]');
  process.exit(0);
}

if (runBench) {
  const rows = runFormatBenchmark();
  if (asJson) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    console.log('| Mesh | Triangles | Binary STL | ASCII STL | 3MF (ZIP) | 3MF vs Binary | Write (STL / 3MF) |');
    console.log('|---|---:|---:|---:|---:|---:|---:|');
    for (const r of rows) {
      const sign = r.deltaVsBinaryPct > 0 ? '+' : '';
      console.log(
        `| ${r.label} | ${r.triangles.toLocaleString('en-US')} | ${r.binaryStl} | ${r.asciiStl} | ${r.threeMf} | ${sign}${r.deltaVsBinaryPct}% | ${r.binaryWriteMs} ms / ${r.threeMfWriteMs} ms |`,
      );
    }
  }
  process.exit(0);
}

let parsed;
let sourceLabel;
if (runDemo) {
  const brokenPositions = buildCubePositions(20, {missingCap: true, addFin: true});
  parsed = parseStl(serializeBinaryStl(brokenPositions));
  sourceLabel = 'synthetic-broken-cube.stl';
} else {
  parsed = parseStl(readFileSync(filePath));
  sourceLabel = filePath;
}

const report = {
  file: sourceLabel,
  format: parsed.format,
  byteLength: parsed.byteLength,
  ...diagnoseMesh(parsed.positions),
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`File: ${report.file} (${report.format.toUpperCase()} STL, ${report.byteLength} bytes)`);
  console.log(`Triangles: ${report.triangleCount} | Unique vertices: ${report.uniqueVertices}`);
  console.log(`Bounds (mm): ${report.boundsMm.x} x ${report.boundsMm.y} x ${report.boundsMm.z}`);
  console.log(
    `Defects: openEdges=${report.openEdges}, nonManifoldEdges=${report.nonManifoldEdges}, flippedHalfEdges=${report.flippedHalfEdges}, degenerateTriangles=${report.degenerateTriangles}`,
  );
  console.log(
    `Volume: signed=${report.signedVolumeMm3} mm^3 (${report.solidVolumeCm3} cm^3, ~${report.solidPlaMassG} g solid PLA) | Watertight: ${report.watertight ? 'PASS' : 'FAIL'}`,
  );
}

if (strict && !report.watertight) {
  process.exit(2);
}
