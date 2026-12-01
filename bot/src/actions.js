import { goals } from 'mineflayer-pathfinder';
const { GoalFollow, GoalNear } = goals;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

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
        case 'stop': this.bot.pathfinder.setGoal(null); this.say('Остановился.'); break;
        case 'explore': await this.explore(); break;
        case 'gather_wood': await this.gatherWood(); break;
        case 'craft': await this.craftUseful(); break;
        case 'gear_up': await this.gearUp(); break;
        case 'build_shelter': await this.buildShelter(); break;
        case 'build_house': await this.buildHouse(); break;
        case 'pvp': await this.pvp(decision.target, speaker); break;
        default: break;
      }
    } catch (e) {
      this.say('Ой, не вышло: ' + String(e.message || e).slice(0, 85) + '. Попробую позже.');
      this.memory.remember('Действие не удалось: ' + String(e.message || e).slice(0, 100));
    } finally { this.busy = false; }
  }
  say(text) { if (text) this.bot.chat(text.slice(0, 180)); }
  async explore() {
    const p = this.bot.entity.position;
    // Occasional harmless hesitation makes movement less robotic.
    if (Math.random() < 0.18) await sleep(900 + Math.random() * 1300);
    const dx = Math.floor(Math.random() * 17) - 8;
    const dz = Math.floor(Math.random() * 17) - 8;
    this.bot.pathfinder.setGoal(new GoalNear(Math.floor(p.x + dx), Math.floor(p.y), Math.floor(p.z + dz), 2));
    this.memory.remember('Отправился исследовать окрестности.');
  }
  async gatherWood() {
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const ids = ['oak_log','spruce_log','birch_log','jungle_log','acacia_log','dark_oak_log','mangrove_log','cherry_log']
      .map(n => mcData.blocksByName[n]?.id).filter(Boolean);
    const block = this.bot.findBlock({ matching: ids, maxDistance: 24 });
    if (!block) return this.say('Рядом деревьев не вижу. Может, я не туда посмотрел.');
    const collect = await import('mineflayer-collectblock');
    if (!this.bot.collectBlock) this.bot.loadPlugin(collect.plugin);
    await this.bot.collectBlock.collect(block);
    this.say('Собрал древесину. Кажется, хватит на инструменты.');
    this.memory.remember('Собрал древесину.');
  }
  async craftItem(name, count = 1) {
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const item = mcData.itemsByName[name];
    if (!item) return false;
    let table = this.bot.findBlock({ matching: mcData.blocksByName.crafting_table?.id, maxDistance: 4 });
    const recipes = this.bot.recipesFor(item.id, null, count, table || null);
    if (!recipes.length) return false;
    await this.bot.craft(recipes[0], count, table || null);
    await sleep(250);
    return true;
  }
  async craftUseful() {
    const inventory = () => this.bot.inventory.items();
    const has = n => inventory().some(i => i.name === n);
    const logs = inventory().filter(i => i.name.endsWith('_log')).reduce((a,i) => a+i.count, 0);
    if (!has('crafting_table') && logs >= 1) {
      await this.craftItem('oak_planks', 1).catch(() => false);
      const planks = inventory().find(i => i.name.endsWith('_planks'));
      if (planks) {
        const mcData = (await import('minecraft-data')).default(this.bot.version);
        const recipe = this.bot.recipesFor(mcData.itemsByName.crafting_table.id, null, 1, null)[0];
        if (recipe) await this.bot.craft(recipe, 1, null);
      }
    }
    const table = this.bot.findBlock({ matching: (await import('minecraft-data')).default(this.bot.version).blocksByName.crafting_table?.id, maxDistance: 4 });
    const targets = [
      ['oak_planks', 4], ['stick', 4], ['wooden_pickaxe', 1],
      ['stone_pickaxe', 1], ['stone_sword', 1], ['torch', 4]
    ];
    let made = false;
    for (const [name, count] of targets) {
      if (has(name)) continue;
      if (await this.craftItem(name, count).catch(() => false)) { made = true; break; }
    }
    this.say(made ? 'Скрафтил кое-что полезное. Не уверен, что выбрал самый лучший рецепт.' : 'Пока не хватает ресурсов или верстака для крафта.');
    this.memory.remember(made ? 'Сделал предмет на верстаке.' : 'Попытался скрафтить предмет, но не хватило условий.');
  }
  async gearUp() {
    const priorities = ['netherite_sword','diamond_sword','iron_sword','stone_sword','wooden_sword',
      'netherite_chestplate','diamond_chestplate','iron_chestplate','chainmail_chestplate','leather_chestplate',
      'netherite_helmet','diamond_helmet','iron_helmet','chainmail_helmet','leather_helmet',
      'netherite_leggings','diamond_leggings','iron_leggings','chainmail_leggings','leather_leggings',
      'netherite_boots','diamond_boots','iron_boots','chainmail_boots','leather_boots'];
    let equipped = 0;
    for (const name of priorities) {
      const item = this.bot.inventory.items().find(i => i.name === name);
      if (!item) continue;
      const slot = name.endsWith('_sword') ? 'hand' : name.split('_').at(-1);
      const dest = ({ helmet: 'head', chestplate: 'torso', leggings: 'legs', boots: 'feet' })[slot] || slot;
      try { await this.bot.equip(item, dest); equipped++; } catch {}
    }
    this.say(equipped ? 'Проверил снаряжение и надел лучшее, что нашёл.' : 'У меня пока нет подходящей брони или оружия.');
  }
  async pvp(target, speaker) {
    const owner = process.env.BOT_OWNER;
    if (!owner || speaker !== owner) return this.say('Я дерусь только по прямой просьбе хозяина сервера.');
    if (!target || target === owner || target === this.bot.username) return this.say('Назови другого игрока для дружеской дуэли.');
    const entity = this.bot.players[target]?.entity;
    if (!entity) return this.say('Не вижу этого игрока рядом. Подойди поближе.');
    this.say('Ладно, попробую дуэль. Я могу и промахнуться!');
    this.bot.pathfinder.setGoal(new GoalFollow(entity, 2), true);
    const until = Date.now() + 12000;
    let swings = 0;
    while (Date.now() < until && this.bot.players[target]?.entity) {
      const current = this.bot.players[target].entity;
      const distance = this.bot.entity.position.distanceTo(current.position);
      if (distance <= 3.2 && this.bot.entity.onGround) {
        // Small chance to hesitate or mistime a swing, without faking damage.
        if (Math.random() > 0.22) { this.bot.attack(current); swings++; }
        await sleep(650 + Math.random() * 350);
      } else await sleep(250);
    }
    this.bot.pathfinder.setGoal(null);
    this.say(swings ? 'Фух, неплохая дуэль. Я пару раз точно промахнулся.' : 'Не получилось нормально подойти для удара.');
  }
  async placeAt(pos, blockName) {
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const current = this.bot.blockAt(pos);
    if (!current || current.name !== 'air' && current.name !== 'cave_air' && current.name !== 'void_air') return false;
    const item = this.bot.inventory.items().find(i => i.name === blockName);
    if (!item) return false;
    const Vec3 = this.bot.entity.position.constructor;
    const neighbours = [
      { d: pos.offset(0,-1,0), face: new Vec3(0,1,0) },
      { d: pos.offset(0,1,0), face: new Vec3(0,-1,0) },
      { d: pos.offset(1,0,0), face: new Vec3(-1,0,0) },
      { d: pos.offset(-1,0,0), face: new Vec3(1,0,0) },
      { d: pos.offset(0,0,1), face: new Vec3(0,0,-1) },
      { d: pos.offset(0,0,-1), face: new Vec3(0,0,1) }
    ];
    const support = neighbours.find(n => {
      const b = this.bot.blockAt(n.d);
      return b && b.boundingBox === 'block';
    });
    if (!support) return false;
    // Move within normal block-interaction reach instead of trying to build from one spot.
    if (this.bot.entity.position.distanceTo(pos) > 4.2) {
      await this.bot.pathfinder.goto(new GoalNear(pos.x, pos.y, pos.z, 3)).catch(() => {});
      if (this.bot.entity.position.distanceTo(pos) > 5.0) return false;
    }
    await this.bot.equip(item, 'hand');
    try { await this.bot.placeBlock(this.bot.blockAt(support.d), support.face); return true; }
    catch { return false; }
  }
  async buildShelter() { return this.buildHouse(true); }
  async buildHouse(small = false) {
    const inventory = this.bot.inventory.items();
    const material = ['oak_planks','spruce_planks','birch_planks','cobblestone','stone_bricks','dirt']
      .find(n => inventory.some(i => i.name === n));
    if (!material) return this.say('Для дома нужны блоки. Сначала соберу материалы.');
    const p = this.bot.entity.position.floored();
    const origin = p.offset(3, -1, 0);
    const width = small ? 5 : 7, depth = small ? 5 : 7, wallHeight = small ? 3 : 4;
    const plan = [];
    // Foundation and floor.
    for (let x=0;x<width;x++) for (let z=0;z<depth;z++) plan.push(origin.offset(x,0,z));
    // Walls, corner supports, windows, and doorway.
    for (let y=1;y<=wallHeight;y++) for (let x=0;x<width;x++) for (let z=0;z<depth;z++) {
      const edge = x===0 || z===0 || x===width-1 || z===depth-1;
      if (!edge || (y===1 && x===Math.floor(width/2) && z===0)) continue;
      const corner = (x===0 || x===width-1) && (z===0 || z===depth-1);
      const window = y===2 && !corner && ((z===0 || z===depth-1) && x%2===1 || (x===0 || x===width-1) && z%2===1);
      if (!window) plan.push(origin.offset(x,y,z));
    }
    // Flat roof with a slight raised ridge for a recognizable house silhouette.
    for (let x=0;x<width;x++) for (let z=0;z<depth;z++) plan.push(origin.offset(x,wallHeight+1,z));
    for (let z=1;z<depth-1;z++) plan.push(origin.offset(Math.floor(width/2),wallHeight+2,z));
    this.say('Попробую построить дом. Это займёт немного времени.');
    let placed = 0, skipped = 0;
    // A little human-like imperfection: one harmless pause and occasional missed placement retry.
    for (let i=0;i<plan.length;i++) {
      const pos = plan[i];
      if (Math.random() < 0.025) { skipped++; continue; }
      if (await this.placeAt(pos, material)) placed++;
      else skipped++;
      if (i % 7 === 0) await sleep(180 + Math.random()*220);
      if (i > 0 && i % 25 === 0) this.say('Строю дальше… Уже ' + placed + ' блоков на месте.');
    }
    this.say(`Дом почти готов: поставил ${placed} блоков. ${skipped ? 'Некоторые места пропустил — потом поправлю.' : 'Вроде получилось ровно!'}`);
    this.memory.remember(`Строил дом: ${placed} блоков поставлено, ${skipped} мест пропущено.`);
  }
}
