import test from 'node:test';
import assert from 'node:assert/strict';
import { Memory } from '../src/memory.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('memory stores recent chat and relationship notes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stepanchik-'));
  const file = path.join(dir, 'memory.json');
  const memory = new Memory(file);
  memory.remember('Привет');
  memory.relationship('Alex', 'Помог с домом');
  const restored = new Memory(file);
  assert.match(restored.summary(), /Привет/);
  assert.match(restored.summary(), /Alex/);
  fs.rmSync(dir, { recursive: true, force: true });
});
