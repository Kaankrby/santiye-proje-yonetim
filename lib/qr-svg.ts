/**
 * Minimal, standards-compliant ISO/IEC 18004 QR Code SVG generator
 * (Versions 1–10, Byte Mode, Error Correction Level M, automatic 8-mask selection).
 * Zero external dependencies — works offline and prints crisp vector SVGs.
 */

type VersionSpec = {
  version: number;
  size: number;
  dataCodewords: number;
  ecCodewordsPerBlock: number;
  blocks: number;
  alignmentCenters: number[];
};

const VERSION_SPECS: readonly VersionSpec[] = [
  {
    version: 1,
    size: 21,
    dataCodewords: 16,
    ecCodewordsPerBlock: 10,
    blocks: 1,
    alignmentCenters: [],
  },
  {
    version: 2,
    size: 25,
    dataCodewords: 28,
    ecCodewordsPerBlock: 16,
    blocks: 1,
    alignmentCenters: [6, 18],
  },
  {
    version: 3,
    size: 29,
    dataCodewords: 44,
    ecCodewordsPerBlock: 26,
    blocks: 1,
    alignmentCenters: [6, 22],
  },
  {
    version: 4,
    size: 33,
    dataCodewords: 64,
    ecCodewordsPerBlock: 18,
    blocks: 2,
    alignmentCenters: [6, 26],
  },
  {
    version: 5,
    size: 37,
    dataCodewords: 86,
    ecCodewordsPerBlock: 24,
    blocks: 2,
    alignmentCenters: [6, 30],
  },
  {
    version: 6,
    size: 41,
    dataCodewords: 108,
    ecCodewordsPerBlock: 16,
    blocks: 4,
    alignmentCenters: [6, 34],
  },
  {
    version: 7,
    size: 45,
    dataCodewords: 124,
    ecCodewordsPerBlock: 18,
    blocks: 4,
    alignmentCenters: [6, 22, 38],
  },
  {
    version: 8,
    size: 49,
    dataCodewords: 154,
    ecCodewordsPerBlock: 22,
    blocks: 4,
    alignmentCenters: [6, 24, 42],
  },
  {
    version: 9,
    size: 53,
    dataCodewords: 182,
    ecCodewordsPerBlock: 22,
    blocks: 5,
    alignmentCenters: [6, 26, 46],
  },
  {
    version: 10,
    size: 57,
    dataCodewords: 216,
    ecCodewordsPerBlock: 26,
    blocks: 5,
    alignmentCenters: [6, 28, 50],
  },
];

// Precomputed BCH(15,5) format info words XORed with 0x5412 for ECC Level M (00) and Masks 0..7
const FORMAT_INFO_M: readonly number[] = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

// GF(256) with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255] ?? 0;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[((GF_LOG[a] ?? 0) + (GF_LOG[b] ?? 0)) % 255] ?? 0;
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = Array.from({ length: poly.length + 1 }, () => 0);
    const factor = GF_EXP[i] ?? 1;
    for (let j = 0; j < poly.length; j += 1) {
      next[j] = (next[j] ?? 0) ^ (poly[j] ?? 0);
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(poly[j] ?? 0, factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: number[], eccCount: number): number[] {
  const gen = rsGeneratorPoly(eccCount);
  const rem = Array.from({ length: eccCount }, () => 0);
  for (const byte of data) {
    const factor = byte ^ (rem[0] ?? 0);
    rem.shift();
    rem.push(0);
    for (let i = 0; i < eccCount; i += 1) {
      rem[i] = (rem[i] ?? 0) ^ gfMul(gen[i + 1] ?? 0, factor);
    }
  }
  return rem;
}

function encodeUtf8(text: string): number[] {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(text));
  }
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return bytes;
}

function countBitsForByteMode(version: number): number {
  return version >= 10 ? 16 : 8;
}

function maxBytesForSpec(spec: VersionSpec): number {
  // 4-bit mode + 8-bit count = 12 bits (2 bytes) for V1..V9; + 16-bit count = 20 bits (3 bytes) for V10+
  return spec.dataCodewords - (spec.version >= 10 ? 3 : 2);
}

function shouldMask(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyFormatBits(
  modules: boolean[][],
  size: number,
  formatBits: number,
): void {
  const fmtBit = (idx: number) => ((formatBits >> idx) & 1) === 1;

  // Top-left format strip
  const topLeftRowCoords = [0, 1, 2, 3, 4, 5, 7, 8];
  for (let i = 0; i < 8; i += 1) {
    modules[topLeftRowCoords[i] ?? 0][8] = fmtBit(i);
  }
  const topLeftColCoords = [7, 5, 4, 3, 2, 1, 0];
  for (let i = 0; i < 7; i += 1) {
    modules[8][topLeftColCoords[i] ?? 0] = fmtBit(i + 8);
  }

  // Top-right & bottom-left format copies
  for (let i = 0; i < 8; i += 1) {
    modules[8][size - 1 - i] = fmtBit(i);
  }
  for (let i = 0; i < 7; i += 1) {
    modules[size - 7 + i][8] = fmtBit(i + 8);
  }
}

function matchesFinderLikePattern(
  grid: boolean[][],
  index: number,
  start: number,
  isRow: boolean,
): boolean {
  let patternA = true;
  let patternB = true;
  // 10111010000 and 00001011101
  const a = [
    true,
    false,
    true,
    true,
    true,
    false,
    true,
    false,
    false,
    false,
    false,
  ];
  const b = [
    false,
    false,
    false,
    false,
    true,
    false,
    true,
    true,
    true,
    false,
    true,
  ];
  for (let k = 0; k < 11; k += 1) {
    const val = Boolean(
      isRow ? grid[index]?.[start + k] : grid[start + k]?.[index],
    );
    if (val !== a[k]) patternA = false;
    if (val !== b[k]) patternB = false;
    if (!patternA && !patternB) return false;
  }
  return true;
}

function computePenaltyScore(grid: boolean[][], size: number): number {
  let penalty = 0;

  // N1: runs of 5+ same-color modules in rows and columns
  for (let r = 0; r < size; r += 1) {
    let runColor = Boolean(grid[r]?.[0]);
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      const color = Boolean(grid[r]?.[c]);
      if (color === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = color;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c += 1) {
    let runColor = Boolean(grid[0]?.[c]);
    let runLen = 1;
    for (let r = 1; r < size; r += 1) {
      const color = Boolean(grid[r]?.[c]);
      if (color === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = color;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // N2: 2x2 blocks of identical color
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = Boolean(grid[r]?.[c]);
      if (
        Boolean(grid[r]?.[c + 1]) === v &&
        Boolean(grid[r + 1]?.[c]) === v &&
        Boolean(grid[r + 1]?.[c + 1]) === v
      ) {
        penalty += 3;
      }
    }
  }

  // N3: finder-like 1:1:3:1:1 patterns bordered by 4 light modules
  for (let i = 0; i < size; i += 1) {
    for (let start = 0; start <= size - 11; start += 1) {
      if (matchesFinderLikePattern(grid, i, start, true)) penalty += 40;
      if (matchesFinderLikePattern(grid, i, start, false)) penalty += 40;
    }
  }

  // N4: dark module ratio deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (grid[r]?.[c]) darkCount += 1;
    }
  }
  const total = size * size;
  penalty += Math.floor(Math.abs(darkCount * 20 - total * 10) / total) * 10;

  return penalty;
}

export function buildQrMatrix(text: string): boolean[][] {
  const payload = encodeUtf8(text);
  const spec =
    VERSION_SPECS.find((item) => maxBytesForSpec(item) >= payload.length) ??
    VERSION_SPECS[VERSION_SPECS.length - 1];
  if (!spec) throw new Error('QR version spec missing.');

  const trimmedPayload = payload.slice(0, maxBytesForSpec(spec));

  // Bit buffer: Mode (0100 = Byte), Count (8 or 16 bits), Data bytes, Terminator
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(trimmedPayload.length, countBitsForByteMode(spec.version));
  for (const b of trimmedPayload) pushBits(b, 8);

  const maxBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let word = 0;
    for (let j = 0; j < 8; j += 1) {
      word = (word << 1) | (bits[i + j] ?? 0);
    }
    dataWords.push(word);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataWords.length < spec.dataCodewords) {
    dataWords.push(padBytes[padIdx % 2] ?? 0xec);
    padIdx += 1;
  }

  // Split into equal or uneven RS blocks (required for V8, V9, V10 ECC M)
  const shortBlockLen = Math.floor(spec.dataCodewords / spec.blocks);
  const numLongBlocks = spec.dataCodewords % spec.blocks;
  const numShortBlocks = spec.blocks - numLongBlocks;
  const dataBlocks: number[][] = [];
  const eccBlocks: number[][] = [];
  let pos = 0;
  for (let b = 0; b < spec.blocks; b += 1) {
    const len = b < numShortBlocks ? shortBlockLen : shortBlockLen + 1;
    const slice = dataWords.slice(pos, pos + len);
    pos += len;
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, spec.ecCodewordsPerBlock));
  }

  const maxBlockLen = shortBlockLen + (numLongBlocks > 0 ? 1 : 0);
  const interleaved: number[] = [];
  for (let i = 0; i < maxBlockLen; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) {
      const block = dataBlocks[b];
      if (block && i < block.length) {
        interleaved.push(block[i] ?? 0);
      }
    }
  }
  for (let i = 0; i < spec.ecCodewordsPerBlock; i += 1) {
    for (let b = 0; b < spec.blocks; b += 1) {
      interleaved.push(eccBlocks[b]?.[i] ?? 0);
    }
  }

  const size = spec.size;
  const baseModules: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );

  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    baseModules[r][c] = dark;
    reserved[r][c] = true;
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const inFinder = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        setFixed(rr, cc, inFinder && (inBorder || inCenter));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const centers = spec.alignmentCenters;
  for (const rCenter of centers) {
    for (const cCenter of centers) {
      const overlapsFinder =
        (rCenter <= 8 && cCenter <= 8) ||
        (rCenter <= 8 && cCenter >= size - 9) ||
        (rCenter >= size - 9 && cCenter <= 8);
      if (overlapsFinder) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFixed(rCenter + dr, cCenter + dc, dist !== 1);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format info areas
  setFixed(size - 8, 8, true);
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }

  // 18-bit BCH(18,6) version info for Versions 7+
  if (spec.version >= 7) {
    let rem = spec.version;
    for (let i = 0; i < 12; i += 1) {
      rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    }
    const verBits = (spec.version << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const dark = ((verBits >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFixed(a, b, dark);
      setFixed(b, a, dark);
    }
  }

  // Place unmasked data + ECC bits in zigzag columns
  const allBits: number[] = [];
  for (const word of interleaved) {
    for (let bit = 7; bit >= 0; bit -= 1) {
      allBits.push((word >> bit) & 1);
    }
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (const offset of [0, -1]) {
        const c = col + offset;
        if (reserved[row]?.[c]) continue;
        baseModules[row][c] = (allBits[bitIdx] ?? 0) === 1;
        bitIdx += 1;
      }
    }
    upward = !upward;
  }

  // Evaluate all 8 ISO/IEC 18004 mask patterns and choose the lowest penalty
  let bestModules = baseModules;
  let bestPenalty = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.map((row) => [...row]);
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (reserved[r]?.[c]) continue;
        if (shouldMask(mask, r, c)) {
          candidate[r][c] = !candidate[r][c];
        }
      }
    }
    applyFormatBits(candidate, size, FORMAT_INFO_M[mask] ?? 0x5412);
    const penalty = computePenaltyScore(candidate, size);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestModules = candidate;
    }
  }

  return bestModules;
}

export function buildQrSvgDataUri(text: string): string {
  const matrix = buildQrMatrix(text);
  const quiet = 4;
  const total = matrix.length + quiet * 2;
  const rects: string[] = [];
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix.length; c += 1) {
      if (matrix[r]?.[c]) {
        rects.push(
          `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`,
        );
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#000000">${rects.join('')}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

