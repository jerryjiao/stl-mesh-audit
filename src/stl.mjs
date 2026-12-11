export function isBinaryStl(buffer) {
  if (buffer.byteLength < 84) return false;
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const count = view.getUint32(80, true);
  if (84 + count * 50 === buffer.byteLength) return true;
  const head = buffer.subarray(0, Math.min(256, buffer.byteLength)).toString('utf8');
  return !(/^\s*solid\b/i.test(head) && /\bfacet\s+normal\b/i.test(head));
}

export function parseBinaryStl(buffer) {
  if (buffer.byteLength < 84) {
    throw new Error(`Truncated Binary STL header: got ${buffer.byteLength} bytes (minimum 84)`);
  }
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const triangleCount = view.getUint32(80, true);
  const expectedBytes = 84 + triangleCount * 50;
  if (buffer.byteLength !== expectedBytes) {
    throw new Error(
      `Truncated or mismatched Binary STL size: header declares ${triangleCount} triangles (${expectedBytes} bytes), actual file is ${buffer.byteLength} bytes`,
    );
  }
  const positions = new Float32Array(triangleCount * 9);
  for (let t = 0; t < triangleCount; t += 1) {
    const base = 84 + t * 50 + 12;
    const out = t * 9;
    for (let k = 0; k < 9; k += 1) {
      positions[out + k] = view.getFloat32(base + k * 4, true);
    }
  }
  return {format: 'binary', triangleCount, positions, byteLength: buffer.byteLength};
}

export function parseAsciiStl(buffer) {
  const text = buffer.toString('utf8');
  const coords = [];
  const vertexRe = /vertex\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/gi;
  let match = vertexRe.exec(text);
  while (match !== null) {
    coords.push(Number(match[1]), Number(match[2]), Number(match[3]));
    match = vertexRe.exec(text);
  }
  if (coords.length === 0 || coords.length % 9 !== 0) {
    throw new Error(`Invalid ASCII STL vertex stream: parsed ${coords.length / 3} vertices`);
  }
  const positions = new Float32Array(coords);
  return {format: 'ascii', triangleCount: positions.length / 9, positions, byteLength: buffer.byteLength};
}

export function parseStl(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  return isBinaryStl(bytes) ? parseBinaryStl(bytes) : parseAsciiStl(bytes);
}

export function serializeBinaryStl(positions, headerText = 'stl-mesh-audit binary stl') {
  const triangleCount = positions.length / 9;
  const out = Buffer.alloc(84 + triangleCount * 50);
  out.write(headerText.slice(0, 79), 0, 'ascii');
  out.writeUInt32LE(triangleCount, 80);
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
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 0) {
      nx /= len;
      ny /= len;
      nz /= len;
    }
    const base = 84 + t * 50;
    out.writeFloatLE(nx, base);
    out.writeFloatLE(ny, base + 4);
    out.writeFloatLE(nz, base + 8);
    for (let k = 0; k < 9; k += 1) {
      out.writeFloatLE(positions[p + k], base + 12 + k * 4);
    }
  }
  return out;
}

export function serializeAsciiStl(positions, name = 'mesh') {
  const triangleCount = positions.length / 9;
  const lines = [`solid ${name}`];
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
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len > 0) {
      nx /= len;
      ny /= len;
      nz /= len;
    }
    lines.push(
      `  facet normal ${nx.toExponential(6)} ${ny.toExponential(6)} ${nz.toExponential(6)}`,
      '    outer loop',
      `      vertex ${ax.toExponential(6)} ${ay.toExponential(6)} ${az.toExponential(6)}`,
      `      vertex ${bx.toExponential(6)} ${by.toExponential(6)} ${bz.toExponential(6)}`,
      `      vertex ${cx.toExponential(6)} ${cy.toExponential(6)} ${cz.toExponential(6)}`,
      '    endloop',
      '  endfacet',
    );
  }
  lines.push(`endsolid ${name}`, '');
  return Buffer.from(lines.join('\n'), 'utf8');
}
