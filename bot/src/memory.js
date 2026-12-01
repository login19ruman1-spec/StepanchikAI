import fs from 'node:fs';
import path from 'node:path';

export class Memory {
  constructor(file = path.resolve('memory.json')) {
    this.file = file;
    this.data = { facts: [], relationships: {}, recent: [] };
    try { this.data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  }
  remember(text) {
    if (!text || typeof text !== 'string') return;
    this.data.recent.push({ at: Date.now(), text: text.slice(0, 300) });
    this.data.recent = this.data.recent.slice(-40);
    this.save();
  }
  relationship(name, note) {
    if (!name || !note) return;
    const old = this.data.relationships[name] || [];
    old.push(note.slice(0, 160));
    this.data.relationships[name] = old.slice(-12);
    this.save();
  }
  summary() {
    return JSON.stringify({
      recent: this.data.recent.slice(-12).map(x => x.text),
      relationships: this.data.relationships
    }).slice(0, 3500);
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }
}
