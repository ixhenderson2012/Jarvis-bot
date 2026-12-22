import type {
  JarvisHardwareAction,
  MicrobitIconName,
  MicrobitPin,
  MicrobitTone,
  ParsedSerialEvent,
  ProtocolMode,
} from '../types/jarvis';

export type LedMatrix = readonly [
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
  readonly [number, number, number, number, number],
];

export const MICROBIT_ICONS: Record<MicrobitIconName, LedMatrix> = {
  HEART: [
    [0, 1, 0, 1, 0],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  HAPPY: [
    [0, 0, 0, 0, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  SAD: [
    [0, 0, 0, 0, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
  ],
  CHECK: [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 1, 0],
    [1, 0, 1, 0, 0],
    [0, 1, 0, 0, 0],
  ],
  ALERT: [
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
  ],
  SKULL: [
    [0, 1, 1, 1, 0],
    [1, 0, 1, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 1, 0, 1, 0],
  ],
  NO: [
    [1, 0, 0, 0, 1],
    [0, 1, 0, 1, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 0, 0, 1],
  ],
  SURPRISED: [
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  CONFUSED: [
    [0, 0, 0, 0, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 1, 0, 1],
  ],
  STAR: [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  DIAMOND: [
    [0, 0, 1, 0, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 0, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  HOUSE: [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 1, 1, 1, 1],
    [0, 1, 0, 1, 0],
    [0, 1, 1, 1, 0],
  ],
  ARROW_UP: [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 0, 1, 0, 1],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
  ],
  ARROW_DOWN: [
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [1, 0, 1, 0, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  CLEAR: [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ],
};

export const VALID_ICON_NAMES = Object.keys(MICROBIT_ICONS) as MicrobitIconName[];
export const VALID_PINS: readonly MicrobitPin[] = ['P0', 'P1', 'P2'];
export const VALID_TONES: readonly MicrobitTone[] = [
  'OK',
  'ALERT',
  'BOOT',
  'CHIME',
  'ERROR',
  'HAPPY',
];

const GLYPH_5X5: Record<string, string[]> = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '111', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['110', '001', '010', '100', '111'],
  '3': ['110', '001', '010', '001', '110'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '110', '001', '110'],
  '6': ['011', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '110'],
  '.': ['0', '0', '0', '0', '1'],
  '!': ['1', '1', '1', '0', '1'],
  '?': ['110', '001', '010', '000', '010'],
  ':': ['0', '1', '0', '1', '0'],
  '-': ['00', '00', '11', '00', '00'],
  '/': ['001', '001', '010', '100', '100'],
  '°': ['11', '11', '00', '00', '00'],
  ' ': ['00', '00', '00', '00', '00'],
};

export function sanitizeForMicrobit(input: string): string {
  return input
    .replace(/[\r\n]+/g, ' ')
    .replace(/[*_`~#>]/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/[^\x20-\x7E°]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateWords(input: string, maxWords: number): string {
  const clean = sanitizeForMicrobit(input);
  if (!clean) return '';
  const words = clean.split(' ');
  if (words.length <= maxWords) return clean;
  return words.slice(0, maxWords).join(' ');
}

export function countActiveLeds(matrix: LedMatrix): number {
  let count = 0;
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      if (matrix[r][c] > 0) count += 1;
    }
  }
  return count;
}

export function textToMatrixColumns(text: string): number[][] {
  const upper = sanitizeForMicrobit(text).toUpperCase();
  const columns: number[][] = [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  ];

  for (const ch of upper) {
    const glyph = GLYPH_5X5[ch] ?? GLYPH_5X5[' '];
    const width = glyph[0].length;
    for (let col = 0; col < width; col += 1) {
      columns.push([
        glyph[0][col] === '1' ? 1 : 0,
        glyph[1][col] === '1' ? 1 : 0,
        glyph[2][col] === '1' ? 1 : 0,
        glyph[3][col] === '1' ? 1 : 0,
        glyph[4][col] === '1' ? 1 : 0,
      ]);
    }
    columns.push([0, 0, 0, 0, 0]);
  }

  columns.push(
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
  );
  return columns;
}

export function sliceMatrixFrame(columns: number[][], offset: number): LedMatrix {
  const rows: number[][] = [[], [], [], [], []];
  for (let c = 0; c < 5; c += 1) {
    const col = columns[offset + c] ?? [0, 0, 0, 0, 0];
    for (let r = 0; r < 5; r += 1) {
      rows[r].push(col[r] ?? 0);
    }
  }
  return rows as unknown as LedMatrix;
}

export function parseIncomingSerialLine(rawInput: string): ParsedSerialEvent {
  const raw = rawInput.trim();
  const upper = raw.toUpperCase();

  if (!raw) {
    return { kind: 'raw', raw: '' };
  }

  if (upper.startsWith('TEMP:') || upper.startsWith('TEMP=')) {
    const parsed = Number.parseFloat(raw.slice(5));
    if (Number.isFinite(parsed)) {
      return { kind: 'temperature', value: Math.round(parsed * 10) / 10, raw };
    }
  }

  if (upper === 'TEMP') {
    return { kind: 'temperature', raw };
  }

  if (upper.startsWith('LIGHT:') || upper.startsWith('LIGHT=')) {
    const parsed = Number.parseInt(raw.slice(6), 10);
    if (Number.isFinite(parsed)) {
      return { kind: 'light', value: Math.max(0, Math.min(255, parsed)), raw };
    }
  }

  if (upper === 'LIGHT') {
    return { kind: 'light', raw };
  }

  if (upper === 'BTN:A' || upper === 'BUTTON:A') {
    return { kind: 'button', button: 'A', raw };
  }
  if (upper === 'BTN:B' || upper === 'BUTTON:B') {
    return { kind: 'button', button: 'B', raw };
  }
  if (upper === 'BTN:AB' || upper === 'BTN:A+B' || upper === 'BUTTON:AB') {
    return { kind: 'button', button: 'AB', raw };
  }
  if (upper === 'LOGO' || upper === 'TOUCH:LOGO') {
    return { kind: 'logo', raw };
  }
  if (upper === 'SHAKE' || upper === 'GESTURE:SHAKE') {
    return { kind: 'shake', raw };
  }
  if (upper.startsWith('ACK:') || upper === 'OK') {
    return { kind: 'ack', raw };
  }

  return { kind: 'raw', raw };
}

export function formatOutgoingSerialFrames(
  actions: JarvisHardwareAction[],
  ledText: string,
  protocolMode: ProtocolMode,
): string[] {
  const cleanText = sanitizeForMicrobit(ledText);

  if (protocolMode === 'plain') {
    return cleanText ? [cleanText] : [];
  }

  const frames: string[] = [];
  for (const action of actions) {
    if (action.type === 'show_icon') {
      frames.push(`ICON:${action.icon}`);
    } else if (action.type === 'set_pin') {
      frames.push(`PIN:${action.pin}:${action.state}`);
    } else if (action.type === 'play_tone') {
      frames.push(`TONE:${action.tone}`);
    }
  }

  if (cleanText) {
    frames.push(`TEXT:${cleanText}`);
  }

  return frames;
}

export function parseCommandFrame(frame: string): {
  icon?: MicrobitIconName;
  pin?: { pin: MicrobitPin; state: boolean };
  tone?: MicrobitTone;
  text?: string;
} {
  const trimmed = frame.trim();
  const upper = trimmed.toUpperCase();

  if (upper.startsWith('ICON:')) {
    const candidate = upper.slice(5).trim() as MicrobitIconName;
    if (candidate in MICROBIT_ICONS) {
      return { icon: candidate };
    }
  }

  if (upper.startsWith('PIN:')) {
    const parts = upper.slice(4).split(':');
    const pin = parts[0]?.trim() as MicrobitPin;
    const stateStr = parts[1]?.trim();
    if (VALID_PINS.includes(pin) && (stateStr === '0' || stateStr === '1')) {
      return { pin: { pin, state: stateStr === '1' } };
    }
  }

  if (upper.startsWith('TONE:')) {
    const tone = upper.slice(5).trim() as MicrobitTone;
    if (VALID_TONES.includes(tone)) {
      return { tone };
    }
  }

  if (upper.startsWith('TEXT:')) {
    return { text: sanitizeForMicrobit(trimmed.slice(5)) };
  }

  if (upper in MICROBIT_ICONS) {
    return { icon: upper as MicrobitIconName };
  }

  return { text: sanitizeForMicrobit(trimmed) };
}
