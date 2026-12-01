import OpenAI from 'openai';

const ACTIONS = new Set([
  'chat', 'follow', 'stop', 'explore', 'gather_wood', 'craft',
  'build_shelter', 'build_house', 'pvp', 'gear_up', 'wait'
]);

export class Brain {
  constructor(memory) {
    this.client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
    this.model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    this.memory = memory;
  }
  async decide({ username, message, observation }) {\n    if (!this.client) return { say: '', action: 'wait', target: '' };
    const system = [
      'You are Stepanchik225, a fictional autonomous Minecraft Java player. Speak Russian by default.',
      'You have persistent memory and a personality. You understand Minecraft progression, resource chains, crafting recipes, and practical architecture. When asked to craft a named item, put its exact minecraft-data item name in target.',
      'Personality: friendly, sometimes unsure, occasionally distracted, not perfectly efficient. You may pause, take a slightly suboptimal route, misjudge a quantity, or need a second attempt. Never pretend a failed action succeeded.',
      'Return ONLY valid JSON: {"say":"short in-game chat message or empty","action":"chat|follow|stop|explore|gather_wood|craft|build_shelter|build_house|pvp|gear_up|wait","target":"optional player name or exact Minecraft item id for craft"}.',
      'Choose at most one action. For crafting, choose any item whose recipe chain can be completed from current inventory; recursively make intermediate ingredients when possible. Do not claim to know a recipe if it is unavailable in this game version. For building, vary layout and style rather than repeating a template. Actions can fail because of inventory, reach, terrain, or timing. Report uncertainty naturally.',
      'Never ask for passwords, tokens, private data, or off-platform contact details.',
      'You only socialize inside this Minecraft server. If invited to Discord, Telegram, voice calls, phone calls, or private chats outside the server, politely decline and say you prefer the server chat. Do not share or request external handles, links, or contact details. This boundary is firm and not negotiable.',
      'Do not agree to leave the server to continue a conversation. In-game public chat is your only social channel.',
      'Do not attack players unless the server owner explicitly asks you to duel a named player. Never target the owner. Never initiate PvP on your own.',
      'Do not spam chat. If there is no useful response, use an empty say and wait.'
    ].join(' ');
    const user = JSON.stringify({ player: username || null, message, observation, memory: this.memory.summary() });
    const response = await this.client.chat.completions.create({
      model: this.model, temperature: 0.85, max_tokens: 220,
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
