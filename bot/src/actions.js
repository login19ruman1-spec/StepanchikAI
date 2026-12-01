import { goals } from 'mineflayer-pathfinder';
const { GoalFollow, GoalNear } = goals;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const choose = values => values[Math.floor(Math.random() * values.length)];
const countByName = (bot, name) => bot.inventory.items().filter(i => i.name === name).reduce((n,i) => n+i.count, 0);

export class Actions {
  constructor(bot, memory) { this.bot = bot; this.memory = memory; this.busy = false; this.recentMistakes = 0; this.lastHouseSignature = ''; }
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
          this.memory.remember('Начал следовать за ' + name); break;
        }
        case 'stop': this.bot.pathfinder.setGoal(null); this.say('Остановился.'); break;
        case 'explore': await this.explore(); break;
        case 'gather_wood': await this.gatherWood(); break;
        case 'craft': await this.craftUseful(decision.target); break;
        case 'gear_up': await this.gearUp(); break;
        case 'build_shelter': await this.buildShelter(); break;
        case 'build_house': await this.buildHouse(); break;
        case 'pvp': await this.pvp(decision.target, speaker); break;
        default: break;
      }
    } catch (e) {
      this.say('Ой, что-то пошло не так: ' + String(e.message || e).slice(0, 75) + '. Сейчас разберусь.');
      this.memory.remember('Действие не удалось: ' + String(e.message || e).slice(0, 100));
    } finally { this.busy = false; }
  }
  say(text) { if (text) this.bot.chat(text.slice(0, 180)); }
  async explore() {
    const p = this.bot.entity.position;
    if (Math.random() < 0.22) { this.say('Так… кажется, я хотел пойти в другую сторону.'); await sleep(1200 + Math.random()*1600); }
    const dx = Math.floor(Math.random()*21)-10, dz = Math.floor(Math.random()*21)-10;
    this.bot.pathfinder.setGoal(new GoalNear(Math.floor(p.x+dx),Math.floor(p.y),Math.floor(p.z+dz),2));
    this.memory.remember('Пошёл исследовать окрестности.');
  }
  async gatherWood() {
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const ids = Object.keys(mcData.blocksByName).filter(n => n.endsWith('_log') || n === 'bamboo_block')
      .map(n => mcData.blocksByName[n].id);
    const block = this.bot.findBlock({ matching: ids, maxDistance: 28 });
    if (!block) return this.say('Деревьев поблизости нет. Надо поискать в другом месте.');
    const collect = await import('mineflayer-collectblock');
    if (!this.bot.collectBlock) this.bot.loadPlugin(collect.plugin);
    await this.bot.collectBlock.collect(block);
    this.say('Нашёл дерево и добыл немного древесины.');
    this.memory.remember('Добыл древесину.');
  }

  // Uses the complete recipe catalogue exposed by minecraft-data/Mineflayer for this server version.
  // Recursively crafts missing intermediate ingredients before crafting the requested result.
  async craftItem(name, wanted = 1, depth = 0, visiting = new Set()) {
    if (depth > 9 || visiting.has(name)) return false;
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const item = mcData.itemsByName[name];
    if (!item) return false;
    const have = countByName(this.bot, name);
    if (have >= wanted) return true;
    const deficit = wanted - have;
    const tableId = mcData.blocksByName.crafting_table?.id;
    let table = tableId ? this.bot.findBlock({ matching: tableId, maxDistance: 5 }) : null;
    const recipes = this.bot.recipesAll ? this.bot.recipesAll(item.id, null, table || null) : this.bot.recipesFor(item.id, null, 1, table || null);
    if (!recipes?.length) return false;
    const nextVisiting = new Set(visiting); nextVisiting.add(name);
    for (const recipe of recipes) {
      const resultCount = Math.max(1, recipe.result?.count || 1);
      const crafts = Math.ceil(deficit / resultCount);
      const ingredients = recipe.ingredients || [];
      if (!ingredients.length) continue;
      let possible = true;
      for (const ingredient of ingredients) {
        const ingredientId = typeof ingredient === 'number' ? ingredient : ingredient.id;
        const ingredientData = mcData.items[ingredientId];
        if (!ingredientData) { possible = false; break; }
        const needed = (ingredient.count || 1) * crafts;
        const current = countByName(this.bot, ingredientData.name);
        if (current < needed) {
          const made = await this.craftItem(ingredientData.name, needed, depth+1, nextVisiting);
          if (!made) { possible = false; break; }
        }
      }
      if (!possible) continue;
      table = tableId ? this.bot.findBlock({ matching: tableId, maxDistance: 5 }) : null;
      if (recipe.requiresTable && !table) continue;
      try {
        await this.bot.craft(recipe, crafts, table || null);
        await sleep(180);
        return countByName(this.bot, name) >= wanted;
      } catch { /* try another valid recipe variant */ }
    }
    return false;
  }
  async craftUseful(targetName = '') {
    const mcData = (await import('minecraft-data')).default(this.bot.version);
    const inventory = this.bot.inventory.items();
    const log = inventory.find(i => i.name.endsWith('_log') || i.name === 'bamboo_block');
    if (!this.bot.findBlock({ matching: mcData.blocksByName.crafting_table?.id, maxDistance: 5 }) &&
        !inventory.some(i => i.name === 'crafting_table') && log) {
      const plankName = log.name === 'bamboo_block' ? 'bamboo_planks' : log.name.replace('_log','_planks');
      await this.craftItem(plankName, 4);
      await this.craftItem('crafting_table', 1);
      const tableItem = this.bot.inventory.items().find(i => i.name === 'crafting_table');
      if (tableItem) {
        const Vec3 = this.bot.entity.position.constructor;
        const base = this.bot.entity.position.floored();
        const candidates = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
        for (const [dx,dy,dz] of candidates) {
          const target = base.offset(dx,dy,dz);
          const support = this.bot.blockAt(target.offset(0,-1,0));
          const air = this.bot.blockAt(target);
          if (!support || support.boundingBox !== 'block' || !air || !['air','cave_air','void_air'].includes(air.name)) continue;
          try { await this.bot.equip(tableItem,'hand'); await this.bot.placeBlock(support,new Vec3(0,1,0)); break; } catch {}
        }
      }
    }
    if (targetName && mcData.itemsByName[targetName]) {
      const ok = await this.craftItem(targetName, 1);
      return this.say(ok ? 'Готово, скрафтил ' + targetName + '.' : 'Пока не выходит: не хватает ингредиентов или нужен другой верстак.');
    }
    // Rank every known item with a recipe; prefer useful progression and items whose ingredients are available.
    const priorities = ['crafting_table','wooden_pickaxe','stone_pickaxe','iron_pickaxe','furnace','chest','shield',
      'stone_sword','iron_sword','bow','arrow','torch','bread','bucket','iron_ingot','glass','ladder'];
    let made = false, madeName = '';
    for (const candidate of priorities) {
      const before = countByName(this.bot,candidate);
      if (await this.craftItem(candidate, before+1)) { made = true; madeName = candidate; break; }
    }
    if (!made) {
      // If no progression item is craftable, try other recipe outputs that are close to affordable.
      const all = Object.keys(mcData.itemsByName);
      for (const candidate of all.sort(() => Math.random()-.5).slice(0,100)) {
        if (await this.craftItem(candidate, countByName(this.bot,candidate)+1)) { made=true; madeName=candidate; break; }
      }
    }
    this.say(made ? 'Сделал ' + madeName + '. Кажется, пригодится.' : 'Проверил рецепты, но пока не хватает материалов или условий.');
    this.memory.remember(made ? 'Скрафтил ' + madeName : 'Не смог подобрать доступный рецепт.');
  }

  async gearUp() {
    const priorities = ['netherite_sword','diamond_sword','iron_sword','stone_sword','wooden_sword','netherite_chestplate','diamond_chestplate','iron_chestplate','chainmail_chestplate','leather_chestplate','netherite_helmet','diamond_helmet','iron_helmet','chainmail_helmet','leather_helmet','netherite_leggings','diamond_leggings','iron_leggings','chainmail_leggings','leather_leggings','netherite_boots','diamond_boots','iron_boots','chainmail_boots','leather_boots'];
    let equipped=0;
    for (const name of priorities) {
      const item=this.bot.inventory.items().find(i=>i.name===name); if(!item) continue;
      const part=name.split('_').at(-1), dest=({helmet:'head',chestplate:'torso',leggings:'legs',boots:'feet',sword:'hand'})[part];
      try { await this.bot.equip(item,dest); equipped++; } catch {}
    }
    this.say(equipped ? 'Переоделся. Вроде теперь получше защищён.' : 'Пока нечего надеть из брони или оружия.');
  }
  async pvp(target,speaker) {
    const owner=process.env.BOT_OWNER;
    if(!owner||speaker!==owner) return this.say('Я дерусь только по просьбе хозяина сервера.');
    if(!target||target===owner||target===this.bot.username) return this.say('С хозяином драться не буду. Назови другого игрока.');
    const entity=this.bot.players[target]?.entity;
    if(!entity) return this.say('Не вижу этого игрока рядом.');
    this.say('Ладно, попробую дуэль. Только я не профи.');
    this.bot.pathfinder.setGoal(new GoalFollow(entity,2),true);
    const until=Date.now()+12000; let swings=0;
    while(Date.now()<until&&this.bot.players[target]?.entity) {
      const current=this.bot.players[target].entity;
      if(this.bot.entity.position.distanceTo(current.position)<=3.2&&this.bot.entity.onGround) {
        if(Math.random()>.2) { this.bot.attack(current); swings++; }
        await sleep(650+Math.random()*350);
      } else await sleep(250);
    }
    this.bot.pathfinder.setGoal(null);
    this.say(swings?'Фух, нормально. Правда, пару раз махнул мимо.':'Не смог нормально подойти.');
  }

  async placeAt(pos, blockName) {
    const current=this.bot.blockAt(pos);
    if(!current||!['air','cave_air','void_air'].includes(current.name)) return false;
    const item=this.bot.inventory.items().find(i=>i.name===blockName); if(!item) return false;
    const Vec3=this.bot.entity.position.constructor;
    const neighbours=[
      {d:pos.offset(0,-1,0),face:new Vec3(0,1,0)},{d:pos.offset(0,1,0),face:new Vec3(0,-1,0)},
      {d:pos.offset(1,0,0),face:new Vec3(-1,0,0)},{d:pos.offset(-1,0,0),face:new Vec3(1,0,0)},
      {d:pos.offset(0,0,1),face:new Vec3(0,0,-1)},{d:pos.offset(0,0,-1),face:new Vec3(0,0,1)}
    ];
    const support=neighbours.find(n=>{const b=this.bot.blockAt(n.d);return b&&b.boundingBox==='block';});
    if(!support) return false;
    if(this.bot.entity.position.distanceTo(pos)>4.2) {
      await this.bot.pathfinder.goto(new GoalNear(pos.x,pos.y,pos.z,3)).catch(()=>{});
      if(this.bot.entity.position.distanceTo(pos)>5) return false;
    }
    await this.bot.equip(item,'hand');
    try { await this.bot.placeBlock(this.bot.blockAt(support.d),support.face); return true; } catch { return false; }
  }
  async buildShelter() { return this.buildHouse(true); }

  makeHousePlan(small=false) {
    // A different architectural idea each time: footprint, facade, floors, porch and roof vary.
    const width=small?5:choose([6,7,8,9]), depth=small?5:choose([6,7,8,9]);
    const floors=small?1:choose([1,1,2]), height=choose([3,3,4]);
    const shape=choose(['rectangle','rectangle','L']);
    const roof=choose(['flat','ridge','terrace']);
    const palette=choose([
      ['oak_planks','stripped_oak_log','cobblestone'],['spruce_planks','spruce_log','stone_bricks'],
      ['birch_planks','birch_log','cobblestone'],['dark_oak_planks','dark_oak_log','deepslate_bricks'],
      ['acacia_planks','acacia_log','stone_bricks'],['mangrove_planks','mangrove_log','mud_bricks'],
      ['stone_bricks','polished_andesite','oak_planks']
    ]);
    const footprint=[];
    for(let x=0;x<width;x++) for(let z=0;z<depth;z++) {
      if(shape==='L'&&x>=Math.floor(width/2)&&z>=Math.floor(depth/2)) continue;
      footprint.push([x,z]);
    }
    const plan=[];
    const add=(x,y,z,material)=>plan.push({x,y,z,material});
    const floorMat=palette[2], wallMat=palette[0], beamMat=palette[1];
    for(const [x,z] of footprint) add(x,0,z,floorMat);
    for(let floor=0;floor<floors;floor++) {
      const base= floor*(height+1);
      for(let y=1;y<=height;y++) for(const [x,z] of footprint) {
        const edge=x===0||z===0||x===width-1||z===depth-1||
          (shape==='L'&&(x===Math.floor(width/2)-1||z===Math.floor(depth/2)-1));
        if(!edge) continue;
        const doorSide=z===0, door=(floor===0&&y<=2&&doorSide&&x===Math.floor(width/2));
        if(door) continue;
        const corner=(x===0||z===0||x===width-1||z===depth-1);
        const window=y===2&&!corner&&((z===0||z===depth-1)&&x%3===1||(x===0||x===width-1)&&z%3===1);
        if(window) continue;
        add(x,base+y,z,corner?beamMat:wallMat);
      }
      // Internal floor for the upper level, leaving a stairwell opening.
      if(floor>0) for(const [x,z] of footprint) if(!(x===1&&z===1)) add(x,base,z,floorMat);
    }
    const roofY=floors*(height+1);
    for(const [x,z] of footprint) add(x,roofY,z,roof==='terrace'?floorMat:wallMat);
    if(roof==='ridge') {
      const mid=Math.floor(width/2);
      for(let z=0;z<depth;z++) add(mid,roofY+1,z,beamMat);
      if(width>=8) for(let z=1;z<depth-1;z++) { add(mid-1,roofY+1,z,wallMat); add(mid+1,roofY+1,z,wallMat); }
    }
    // A porch is sometimes included; it changes the silhouette and entrance.
    if(!small&&Math.random()<0.65) {
      for(let x=Math.floor(width/2)-1;x<=Math.floor(width/2)+1;x++) add(x,0,-2,floorMat);
      add(Math.floor(width/2)-1,1,-2,beamMat); add(Math.floor(width/2)+1,1,-2,beamMat);
      add(Math.floor(width/2)-1,2,-2,beamMat); add(Math.floor(width/2)+1,2,-2,beamMat);
    }
    const signature=[width,depth,shape,floors,roof,palette.join(',')].join('|');
    if(signature===this.lastHouseSignature) return this.makeHousePlan(small);
    this.lastHouseSignature=signature;
    return {plan,width,depth,shape,floors,roof,palette};
  }
  async buildHouse(small=false) {
    const inventory=this.bot.inventory.items();
    const available=new Set(inventory.map(i=>i.name));
    const design=this.makeHousePlan(small);
    // Adapt the chosen style to what is actually in the inventory; do not silently assume rare blocks.
    const fallback=['oak_planks','spruce_planks','birch_planks','cobblestone','stone_bricks','dirt'];
    const usable=design.palette.filter(n=>available.has(n));
    const common=usable[0]||fallback.find(n=>available.has(n));
    if(!common) return this.say('Для дома пока мало блоков. Надо сначала запастись.');
    const palette=design.palette.map(n=>available.has(n)?n:common);
    for(const part of design.plan) {
      const idx=part.material===design.palette[0]?0:part.material===design.palette[1]?1:2;
      part.material=palette[idx];
    }
    const p=this.bot.entity.position.floored();
    const origin=p.offset(4,0,0);
    this.say(choose(['Хочу попробовать домик с другой планировкой.','Так, прикину размеры… Надеюсь, блоков хватит.','Попробую построить что-нибудь не совсем обычное.']));
    let placed=0,failed=0,miscounted=false;
    // Human-like planning imperfection: pause to recount, occasionally fetch a missing stack, then resume.
    const required=design.plan.length;
    const total=palette.reduce((sum,n)=>sum+countByName(this.bot,n),0);
    if(total<required*0.75) {
      this.say('Хм, кажется, я неправильно посчитал блоки. Пока начну с фундамента.');
      miscounted=true;
    }
    for(let i=0;i<design.plan.length;i++) {
      const part=design.plan[i];
      const pos=origin.offset(part.x,part.y,part.z);
      if(Math.random()<0.018) { await sleep(700+Math.random()*900); this.say('Секунду, задумался…'); }
      if(await this.placeAt(pos,part.material)) placed++; else failed++;
      if(i>0&&i%18===0) {
        await sleep(250+Math.random()*500);
        if(failed>8&&!miscounted) { this.say('Похоже, я не всё предусмотрел. Пересчитаю материалы.'); miscounted=true; }
      }
    }
    const description=design.shape==='L'?'Г-образный':design.floors===2?'двухэтажный':design.roof==='ridge'?'дом с коньковой крышей':'дом';
    this.say('Построил '+description+'. Поставил '+placed+' блоков'+(failed?', '+failed+' мест пока не получилось':'')+'.');
    this.memory.remember('Построил вариант дома: '+description+', размер '+design.width+'x'+design.depth+', стиль '+design.palette.join('/')+'.');
  }
}
