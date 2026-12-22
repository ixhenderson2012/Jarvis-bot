import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countActiveLeds,
  formatOutgoingSerialFrames,
  MICROBIT_ICONS,
  parseCommandFrame,
  parseIncomingSerialLine,
  sanitizeForMicrobit,
  sliceMatrixFrame,
  textToMatrixColumns,
  truncateWords,
} from './microbitProtocol';

test('all built-in icons are valid 5x5 binary matrices', () => {
  for (const [name, matrix] of Object.entries(MICROBIT_ICONS)) {
    assert.equal(matrix.length, 5, `${name} should have 5 rows`);
    for (const row of matrix) {
      assert.equal(row.length, 5, `${name} rows should have 5 columns`);
      for (const cell of row) {
        assert.ok(cell === 0 || cell === 1, `${name} cells must be 0 or 1`);
      }
    }
  }
  assert.equal(countActiveLeds(MICROBIT_ICONS.HEART), 16);
  assert.equal(countActiveLeds(MICROBIT_ICONS.CLEAR), 0);
});

test('sanitizeForMicrobit strips markdown, smart quotes, and newlines', () => {
  assert.equal(
    sanitizeForMicrobit('**All systems**\n“nominal” — ready! 🚀'),
    'All systems "nominal" - ready!',
  );
  assert.equal(truncateWords('One two three four five six seven eight nine ten', 8), 'One two three four five six seven eight');
});

test('parseIncomingSerialLine parses micro:bit sensor and button frames', () => {
  assert.deepEqual(parseIncomingSerialLine('TEMP:24.5'), {
    kind: 'temperature',
    value: 24.5,
    raw: 'TEMP:24.5',
  });
  assert.deepEqual(parseIncomingSerialLine('LIGHT:188'), {
    kind: 'light',
    value: 188,
    raw: 'LIGHT:188',
  });
  assert.deepEqual(parseIncomingSerialLine('LIGHT:999'), {
    kind: 'light',
    value: 255,
    raw: 'LIGHT:999',
  });
  assert.deepEqual(parseIncomingSerialLine('BTN:A'), {
    kind: 'button',
    button: 'A',
    raw: 'BTN:A',
  });
  assert.deepEqual(parseIncomingSerialLine('SHAKE'), {
    kind: 'shake',
    raw: 'SHAKE',
  });
  assert.deepEqual(parseIncomingSerialLine('ACK:ICON:HEART'), {
    kind: 'ack',
    raw: 'ACK:ICON:HEART',
  });
});

test('formatOutgoingSerialFrames formats both command and plain text modes', () => {
  const actions = [
    { type: 'show_icon' as const, icon: 'HEART' as const },
    { type: 'set_pin' as const, pin: 'P0' as const, state: 1 as const },
    { type: 'play_tone' as const, tone: 'OK' as const },
  ];

  assert.deepEqual(formatOutgoingSerialFrames(actions, 'All set, sir.', 'command'), [
    'ICON:HEART',
    'PIN:P0:1',
    'TONE:OK',
    'TEXT:All set, sir.',
  ]);

  assert.deepEqual(formatOutgoingSerialFrames(actions, 'All set, sir.', 'plain'), [
    'All set, sir.',
  ]);
});

test('parseCommandFrame recognizes ICON, PIN, TONE, TEXT, and bare icon names', () => {
  assert.deepEqual(parseCommandFrame('ICON:CHECK'), { icon: 'CHECK' });
  assert.deepEqual(parseCommandFrame('PIN:P2:1'), { pin: { pin: 'P2', state: true } });
  assert.deepEqual(parseCommandFrame('TONE:ALERT'), { tone: 'ALERT' });
  assert.deepEqual(parseCommandFrame('TEXT:Hello'), { text: 'Hello' });
  assert.deepEqual(parseCommandFrame('HEART'), { icon: 'HEART' });
});

test('textToMatrixColumns generates padded 5-row scrolling frames', () => {
  const cols = textToMatrixColumns('HI');
  assert.ok(cols.length > 10);
  const frame = sliceMatrixFrame(cols, 0);
  assert.equal(frame.length, 5);
  assert.equal(countActiveLeds(frame), 0);
  const middleFrame = sliceMatrixFrame(cols, 5);
  assert.ok(countActiveLeds(middleFrame) > 0);
});
