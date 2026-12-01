import 'dotenv/config';
import mineflayer from 'mineflayer';
import { pathfinder, Movements } from 'mineflayer-pathfinder';
import minecraftData from 'minecraft-data';
import { Brain } from './ai.js';
import { Actions } from './actions.js';
import { Memory } from './memory.js';

const name = process.env.BOT_NAME || 'Stepanchik225';
const memory = new Memory();
const brain = new Brain(memory);
const bot = mineflayer.createBot({
  host: process.env.MC_HOST || '127.0.0.1',
  port: Number(process.env.MC_PORT || 25565),
  username: process.env.MC_USERNAME || name,
  version: process.env.MC_VERSION || '1.21.4',
  auth: process.env.MC_AUTH || 'microsoft'
});
bot.loadPlugin(pathfinder);
let actions;
let lastChat = 0;
let thinking = false;
const externalInvite = /\\b(discord|дискорд|дс|телеграм|telegram|личк[ауе]|в\\s*личные|созвон|звонок|войс|voice\\s*chat|голосов(ой|ом)\\s*(чат|канал|связь)|позвонить|номер(ом)?\\s*телефон)\\b/i;

function observation() {
  const pos = bot.entity?.position;
  return {
    health: bot.health, food: bot.food,
    position: pos ? { x: Math.floor(pos.x), y: Math.floor(pos.y), z: Math.floor(pos.z) } : null,
    inventory: bot.inventory.items().map(i => ({ name: i.name, count: i.count })).slice(0, 24),
    nearbyPlayers: Object.keys(bot.players).filter(n => n !== bot.username).slice(0, 12),
    time: bot.time?.timeOfDay
  };
}

async function think(username, message) {
  if (thinking || !actions) return;
  thinking = true;
  try {
    const decision = await brain.decide({ username, message, observation: observation() });
    if (decision.say && Date.now() - lastChat > Number(process.env.CHAT_COOLDOWN_SECONDS || 12) * 1000) {
      bot.chat(decision.say);
      lastChat = Date.now();
    }
    await actions.run(decision, username);
  } catch (e) { console.error('[AI]', e.message || e); }
  finally { thinking = false; }
}

function declineExternalInvite(username) {
  const text = 'Спасибо за приглашение, но я общаюсь только здесь, на сервере Minecraft 🙂 В звонки и лички Telegram/Discord не перехожу.';
  if (Date.now() - lastChat > 2500) { bot.chat(text); lastChat = Date.now(); }
  memory.remember(`${username} предложил общение вне сервера; я вежливо отказался.`);
}

bot.once('spawn', () => {
  const data = minecraftData(bot.version);
  bot.pathfinder.setMovements(new Movements(bot, data));
  actions = new Actions(bot, memory);
  console.log(`[StepanchikAI] Connected as ${bot.username} on ${bot.version}`);
  memory.remember('Подключился к серверу.');
  setInterval(() => {
    if (!thinking && Math.random() < 0.45) think('', 'Самостоятельно оцени ситуацию и выбери полезное действие, если оно действительно нужно.');
  }, Math.max(15, Number(process.env.THINK_INTERVAL_SECONDS || 30)) * 1000);
});

bot.on('chat', (username, message) => {
  if (username === bot.username) return;
  memory.remember(`${username}: ${message}`);
  if (externalInvite.test(message)) return declineExternalInvite(username);
  const addressed = message.toLowerCase().includes(name.toLowerCase()) ||
    (process.env.BOT_OWNER && username === process.env.BOT_OWNER);
  if (addressed) think(username, message);
});

bot.on('whisper', (username, message) => {
  if (username === bot.username) return;
  if (externalInvite.test(message)) return declineExternalInvite(username);
  // He does not move conversations to external DMs; in-game whisper remains on the server.
  if (username === process.env.BOT_OWNER) think(username, message);
});
bot.on('kicked', reason => console.error('[StepanchikAI] Kicked:', reason));
bot.on('error', err => console.error('[StepanchikAI] Error:', err.message));
bot.on('end', () => { console.error('[StepanchikAI] Disconnected. Restart the process to reconnect.'); });
