import { goals } from 'mineflayer-pathfinder';
const { GoalFollow, GoalNear } = goals;

export class Actions {
  constructor(bot, memory) { this.bot = bot; this.memory = memory; this.busy = false; }
  async run(decision, speaker) {
    if (this.busy) return;
    this.busy = true;
    try {
      switch (decision.action) {
        case 'follow': {
          const name = decision.target || speaker;
          const player = this.bot.players[name]?.entity;
          if (!player) return this.say('Я пока не вижу этого игрока.');
          this.bot.pathfinder.setGoal(new GoalFollow(player, 2), true);
          this.memory.remember('Начал следовать за ' + name);
          break;
        }
        case 'stop':
          this.bot.pathfinder.setGoal(null);
          this.say('Остановился.');
          break;
        case 'explore':
          await this.explore();
          break;
        case 'gather_wood':
          await this.gatherWood();
          break;
        case 'build_shelter':
          await this.buildShelter();
          break;
        case 'chat':
        case 'wait':
        default: break;
      }
    } catch (e) {
      this.say('Не получилось выполнить действие: ' + String(e.message || e).slice(0, 100));
    } finally { this.busy = false; }
  }
  say(text) { if (text) this.bot.chat(text.slice(0, 180)); }
  async explore() {
    const p = this.bot.entity.position;
    const dx = Math.floor(Math.random() * 15) - 7;
    const dz = Math.floor(Math.random() * 15) - 7;
    this.bot.pathfinder.setGoal(new GoalNear(Math.floor(p.x + dx), Math.floor(p.y), Math.floor(p.z + dz), 2));
    this.memory.remember('Отправился исследовать окрестности.');
  }
  async gatherWood() {
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const ids = ['oak_log','spruce_log','birch_log','jungle_log','acacia_log','dark_oak_log','mangrove_log','cherry_log']
      .map(n => mcData.blocksByName[n]?.id).filter(Boolean);
    const block = this.bot.findBlock({ matching: ids, maxDistance: 24 });
    if (!block) return this.say('Рядом не вижу деревьев. Попробую позже.');
    const collect = await import('mineflayer-collectblock');
    if (!this.bot.collectBlock) this.bot.loadPlugin(collect.plugin);
    await this.bot.collectBlock.collect(block);
    this.say('Собрал немного древесины.');
    this.memory.remember('Собрал древесину.');
  }
  async buildShelter() {
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const candidates = ['oak_planks','cobblestone','dirt'];
    const blockName = candidates.find(n => this.bot.inventory.items().some(i => i.name === n));
    if (!blockName) return this.say('Для строительства нужны доски, булыжник или земля.');
    const item = this.bot.inventory.items().find(i => i.name === blockName);
    const reference = this.bot.blockAt(this.bot.entity.position.offset(0, -1, 0));
    if (!reference || reference.boundingBox !== 'block') return this.say('Здесь неудобное место для строительства.');
    const base = this.bot.entity.position.floored().offset(2, 0, 0);
    const place = async (x,y,z) => {
      const ref = this.bot.blockAt(base.offset(x,y,z).offset(0,-1,0));
      if (!ref || ref.boundingBox !== 'block') return;
      const slot = this.bot.inventory.items().find(i => i.name === blockName);
      if (!slot) return;
      await this.bot.equip(slot, 'hand');
      await this.bot.placeBlock(ref, { x: 0, y: 1, z: 0 });
    };
    // Small 3x3 floor and one-block-high perimeter; leave one doorway open.
    for (let x=0;x<3;x++) for (let z=0;z<3;z++) await place(x,0,z);
    for (let x=0;x<3;x++) for (let z=0;z<3;z++) {
      if ((x===1 && z===0) || (x===1 && z===2) || (x===0 && z===1) || (x===2 && z===1)) continue;
      await place(x,1,z);
    }
    this.say('Я построил небольшое укрытие. Нужно будет добавить крышу.');
    this.memory.remember('Построил небольшое укрытие.');
  }
}
