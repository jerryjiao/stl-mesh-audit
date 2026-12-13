# stl-mesh-audit

Zero-dependency Node.js CLI for pre-slice **STL mesh topology diagnostics** and reproducible **Binary STL vs. ASCII STL vs. 3MF** size/speed benchmarks.

- **Zero npm runtime dependencies** — uses only Node.js built-ins (`node:zlib`, `node:fs`, `node:perf_hooks`).
- **Offline & deterministic** — inspect Binary and ASCII STL files before slicing in Bambu Studio, OrcaSlicer, PrusaSlicer, or UltiMaker Cura.
- **Browser companion** — need interactive 3D redline inspection, one-click `manifold-3d` WebAssembly watertight repair, or G-code preview without installing anything? Use **[STL Repair Lab](https://stlrepairlab.com/)** (100% browser-local WASM, zero file uploads).

## What It Checks

| Diagnostic Check | Formula / Rule | Why Slicers Care |
|---|---|---|
| Binary STL truncation | `byteLength === 84 + 50 * triangleCount` | Catches interrupted CAD exports or corrupt downloads immediately |
| Open boundary edges (`openEdges`) | Undirected edge shared by exactly `1` triangle | Unsealed holes cause missing layers or solid infill leaks |
| Non-manifold edges (`nonManifoldEdges`) | Undirected edge shared by `>= 3` triangles | Triggers Bambu Studio / OrcaSlicer / PrusaSlicer non-manifold warnings |
| Flipped half-edges (`flippedHalfEdges`) | Duplicate directed half-edge `a -> b` | Indicates inconsistent local triangle winding / inverted normals |
| Degenerate triangles (`degenerateTriangles`) | Zero-area or duplicate-vertex facets | Stalls boolean Cut tools and slicer perimeter generation |
| Signed volume (`signedVolumeMm3`) | `(1 / 6) * sum(v0 . (v1 x v2))` | Negative total volume flags an inside-out shell; derives solid PLA mass (`1.24 g/cm³`) |

## Quick Start

Requires Node.js 18+. No `npm install` needed.

```bash
git clone https://github.com/jerryjiao/stl-mesh-audit.git
cd stl-mesh-audit

node bin/stl-audit.mjs path/to/model.stl
node bin/stl-audit.mjs path/to/model.stl --json --strict
```

Run the built-in synthetic broken-mesh demo (`missing cap + non-manifold fin`):

```bash
npm run demo
```

Sample output:

```text
File: synthetic-broken-cube.stl (BINARY STL, 634 bytes)
Triangles: 11 | Unique vertices: 8
Bounds (mm): 20 x 20 x 20
Defects: openEdges=6, nonManifoldEdges=1, flippedHalfEdges=1, degenerateTriangles=0
Volume: signed=8000 mm^3 (8 cm^3, ~9.92 g solid PLA) | Watertight: FAIL
```

Use `--strict` in CI or automated print-farm queues to exit with code `2` whenever `watertight` is `false`.

## Reproducible Binary STL vs. ASCII STL vs. 3MF Benchmark

Run the self-contained benchmark on your own machine:

```bash
npm run bench
```

Measured locally with `node bin/stl-audit.mjs --bench` (Node.js v22, `zlib.deflateRawSync` level 6, `unit="millimeter"`):

| Mesh | Triangles | Binary STL | ASCII STL | 3MF (ZIP) | 3MF vs. Binary | Write (STL / 3MF) |
|---|---:|---:|---:|---:|---:|---:|
| 12-tri cube | 12 | 684 B | 2.80 KB | 1.01 KB | +51% | 0.2 ms / 1.2 ms |
| 1,000-tri shell | 1,000 | 48.91 KB | 236.35 KB | 10.35 KB | -78.8% | 2.3 ms / 4.5 ms |
| 10,000-tri bracket | 10,000 | 488.36 KB | 2.31 MB | 72.55 KB | -85.1% | 2.8 ms / 32.9 ms |
| 20,000-tri enclosure | 20,000 | 976.64 KB | 4.62 MB | 142.72 KB | -85.4% | 2.3 ms / 62.7 ms |
| 100,000-tri housing | 100,000 | 4.77 MB | 23.08 MB | 746.34 KB | -84.7% | 9.2 ms / 325.1 ms |

Key takeaway: 3MF carries a fixed ZIP/XML overhead on tiny parts (`< 50` triangles), but shrinks mechanical and organic meshes by roughly **78–85%** while storing explicit `unit="millimeter"` metadata.

## Testing

```bash
npm test
```

Verifies Binary/ASCII round-trip volume invariance, truncated-file rejection, open-edge / non-manifold / inverted-shell / degenerate-triangle detection, and PKZIP 3MF serialization.

## Browser-Local Repair & Troubleshooting Guides

If `stl-audit` flags topology defects and you need interactive browser-local repair (especially on macOS or Linux where Bambu Studio and PrusaSlicer omit the Windows-only COM repair button):

- **[STL Repair Lab](https://stlrepairlab.com/)** — Free browser-local `manifold-3d` WebAssembly STL repair with 3D redline overlay (0 bytes uploaded)
- **[Fix Non-Manifold Edges Guide](https://stlrepairlab.com/fix-non-manifold-edges)** — Cross-slicer error matrix for Bambu Studio, OrcaSlicer, PrusaSlicer, and Cura
- **[Bambu Studio Fix Model on Mac & Linux](https://stlrepairlab.com/bambu-studio-fix-model-mac)** — Preserve plate coordinates via `Replace with STL` without a Windows VM
- **[3MF vs. STL Decision Guide](https://stlrepairlab.com/3mf-vs-stl)** — 6-scenario workflow matrix & measured compression thresholds
- **[3MF to STL Converter](https://stlrepairlab.com/3mf-to-stl)** / **[STL to 3MF Packager](https://stlrepairlab.com/stl-to-3mf)** / **[Local G-code Viewer](https://stlrepairlab.com/gcode-viewer)**
- **[STL File Repair: Header & 84+50N Byte Integrity](https://stlrepairlab.com/stl-file-repair)** — Bypass the legacy `"solid"` binary header trap and verify truncated exports
- **[STL mm to Inches Scale Fix (25.4x / 1000x)](https://stlrepairlab.com/stl-mm-to-inches-scale-fix)** — Bidirectional mm/cm/m/inch slicer percentage matrix for Fusion, Blender, SolidWorks & Tinkercad
- **[STL to STEP Readiness Auditor](https://stlrepairlab.com/stl-to-step-when-you-need-cad)** / **[STEP to STL Tolerance Calculator](https://stlrepairlab.com/step-to-stl)** — Local chord-height, angular deviation, CAD face ceiling, and bore-shrink calculators
- **[STL to G-code Firmware & Nozzle Safety Validator](https://stlrepairlab.com/stl-to-gcode)** — Validate Marlin/Klipper/Bambu `M82`/`M83` Start G-code and volumetric nozzle flow caps before printing
- **[OBJ to STL Converter](https://stlrepairlab.com/obj-to-stl)** — Browser-local N-gon triangulation and Y-up to Z-up axis conversion

## Remote MCP Server (Read-Only Docs)

[![STL Repair Lab MCP connector](https://glama.ai/mcp/connectors/com.stlrepairlab/stl-repair-lab/badges/score.svg)](https://glama.ai/mcp/connectors/com.stlrepairlab/stl-repair-lab)

AI coding agents can query the same STL/3MF/STEP/G-code troubleshooting documentation over Streamable HTTP with zero authentication:

- **Endpoint**: `https://stlrepairlab.com/mcp`
- **Official MCP Registry**: `com.stlrepairlab/stl-repair-lab`
- **Glama Connector**: [glama.ai/mcp/connectors/com.stlrepairlab/stl-repair-lab](https://glama.ai/mcp/connectors/com.stlrepairlab/stl-repair-lab)

## License

MIT
