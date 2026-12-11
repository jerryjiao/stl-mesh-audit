import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {buildCubePositions, diagnoseMesh} from '../src/diagnose.mjs';
import {parseStl, serializeAsciiStl, serializeBinaryStl} from '../src/stl.mjs';
import {serialize3mfZip} from '../src/threemf.mjs';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');

test('watertight 20mm cube round-trips binary and ASCII STL with exact 8 cm3 volume', () => {
  const cube = buildCubePositions(20);
  const bin = serializeBinaryStl(cube);
  assert.equal(bin.length, 84 + 12 * 50);
  const parsedBin = parseStl(bin);
  assert.equal(parsedBin.format, 'binary');
  const diagBin = diagnoseMesh(parsedBin.positions);
  assert.equal(diagBin.watertight, true);
  assert.equal(diagBin.openEdges, 0);
  assert.equal(diagBin.nonManifoldEdges, 0);
  assert.equal(diagBin.signedVolumeMm3, 8000);
  assert.equal(diagBin.solidVolumeCm3, 8);

  const ascii = serializeAsciiStl(cube);
  const parsedAscii = parseStl(ascii);
  assert.equal(parsedAscii.format, 'ascii');
  assert.equal(diagnoseMesh(parsedAscii.positions).watertight, true);
});

test('truncated Binary STL throws deterministic size formula error', () => {
  const valid = serializeBinaryStl(buildCubePositions(20));
  const truncated = valid.subarray(0, valid.length - 10);
  assert.throws(() => parseStl(truncated), /Truncated or mismatched Binary STL size/);
});

test('diagnoseMesh detects open boundary edges, non-manifold edges, inverted shells, and degenerate slivers', () => {
  const openCube = diagnoseMesh(buildCubePositions(20, {missingCap: true}));
  assert.equal(openCube.watertight, false);
  assert.equal(openCube.openEdges, 4);

  const nonManifold = diagnoseMesh(buildCubePositions(20, {addFin: true}));
  assert.equal(nonManifold.watertight, false);
  assert.ok(nonManifold.nonManifoldEdges >= 1);

  const inverted = diagnoseMesh(buildCubePositions(20, {invert: true}));
  assert.equal(inverted.watertight, false);
  assert.equal(inverted.invertedShell, true);
  assert.equal(inverted.signedVolumeMm3, -8000);

  const degen = new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0]);
  assert.equal(diagnoseMesh(degen).degenerateTriangles, 1);
});

test('3MF ZIP serializer writes valid PKZIP archive and demo CLI reports exact open + non-manifold defects', () => {
  const cube = buildCubePositions(20);
  const mf = serialize3mfZip(cube);
  assert.equal(mf.readUInt32LE(0), 0x04034b50);

  const out = execFileSync('node', [join(root, 'bin/stl-audit.mjs'), '--demo', '--json'], {encoding: 'utf8'});
  const report = JSON.parse(out);
  assert.equal(report.watertight, false);
  assert.equal(report.openEdges, 6);
  assert.equal(report.nonManifoldEdges, 1);
});
