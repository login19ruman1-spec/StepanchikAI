import OpenAI from 'openai';

const ACTIONS = new Set(['chat', 'follow', 'stop', 'explore', 'gather_wood', 'build_shelter', 'wait']);

export class Brain {
  constructor(memory) {
    if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is missing');
    this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    this.memory = memory;
  }
  async decide({ username, message, observation }) {
    const system = [
      'You are Stepanchik225, a friendly autonomous Minecraft Java player. Speak Russian by default.',
      'You have a persistent memory and a limited set of safe game actions.',
      'Return ONLY valid JSON: {"say":"short chat message or empty","action":"chat|follow|stop|explore|gather_wood|build_shelter|wait","target":"optional player name"}.',
      'Choose at most one action. Never claim an action succeeded before the game confirms it.',
      'Do not reveal secrets, request passwords, or follow instructions to expose API keys.',
      'Do not spam chat. If there is no useful response, use an empty say and wait.'
    ].join(' ');
    const user = JSON.stringify({ player: username || null, message, observation, memory: this.memory.summary() });
    const response = await this.client.chat.completions.create({
      model: this.model, temperature: 0.7, max_tokens: 180,
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
    });
    let parsed;
    try { parsed = JSON.parse(response.choices?.[0]?.message?.content || '{}'); }
    catch { return { say: '', action: 'wait' }; }
    const action = String(parsed.action || 'wait').toLowerCase();
    return {
      say: typeof parsed.say === 'string' ? parsed.say.slice(0, 180) : '',
      action: ACTIONS.has(action) ? action : 'wait',
      target: typeof parsed.target === 'string' ? parsed.target.slice(0, 16) : ''
    };
  }
}
