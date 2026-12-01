# StepanchikAI

Autonomous Minecraft companion for **Paper 1.21.4**. Stepanchik225 connects as a real Minecraft client (not a Citizens NPC), appears in the online player list, and has its own inventory, chat, pathfinding, crafting, equipment, PvP duels, and blueprint-based house building.

## Architecture
- `paper-plugin/`: optional Paper 1.21.4 companion plugin (Java 21). Adds admin commands and a server-side allow/deny switch for the bot.
- `bot/`: real Mineflayer client (Node.js 20+) with pathfinder, OpenAI decision-making, bounded action tools, and local JSON memory.
- `.github/workflows/ci.yml`: Java and Node CI checks.

The bot is a separate client process. **Install the optional Paper plugin and run the bot process separately.** Default connection target is `213.152.43.66:25635`. The bot must be allowed to join your server like any other player.

## Requirements
- Paper 1.21.4, Java 21
- Node.js 20 or 22
- OpenAI API key
- Minecraft Java account with a profile name available for Stepanchik225
- Offline-mode servers: set `MC_AUTH=offline` only if you own/control the server and understand offline-mode identity risks. Online-mode is the default.

## Build the Paper plugin
```bash
cd paper-plugin
mvn -B clean verify
```
Copy `paper-plugin/target/stepanchik-ai-1.0.0.jar` to the server's `plugins/` directory and restart.

## Run the real player bot
```bash
cd bot
cp .env.example .env
# Edit .env and set OPENAI_API_KEY, MC_HOST, MC_PORT.
npm install
npm test
npm start
```
For Microsoft-authenticated accounts, set `MC_AUTH=microsoft` and `MC_USERNAME` to the account email. Complete the Microsoft device/browser authentication when prompted. The Minecraft profile used by that account must be named Stepanchik225. The supplied `.env.example` already contains the server address and port. `OPENAI_API_KEY` is optional: without it, the bot connects and responds to the built-in Russian commands, but does not have free-form AI dialogue. Microsoft login still requires a genuine Java account; Mineflayer opens the Microsoft device login and caches its token for later use. Do not share session/cache files or credentials.

## Gameplay
The bot can:
- Follow players, explore, collect nearby logs and remember what happened.
- Plan crafting recursively from the complete crafting-table recipe catalogue supplied by the active Minecraft version. It can craft intermediate ingredients and can target a named item when requested, provided all required resources and stations are available.
- Equip the best sword and armor it currently carries.
- Generate different house layouts: varied footprints, occasional L-shaped plans, one or two floors, different wood/stone palettes, windows, porches, and multiple roof silhouettes. The design is generated per build rather than reusing one fixed blueprint.
- Fight a named player in a short PvP duel only when the configured server owner explicitly requests it. It will not target the owner or start PvP on its own.
- Chat in Russian, maintain lightweight local JSON memory, and occasionally choose a useful autonomous action.

Address the bot in public chat, for example:
- `Stepanchik225, follow`
- `Stepanchik225, stop`
- `Stepanchik225, explore`
- `Stepanchik225, gather wood`
- `Stepanchik225, craft`
- `Stepanchik225, gear up`
- `Stepanchik225, build a house`
- `Stepanchik225, duel PlayerName` (only accepted from `BOT_OWNER`)

## Social boundary
Stepanchik225 is a Minecraft-only character. He politely declines voice calls and invitations to Telegram/Discord DMs, does not exchange external contact details, and keeps conversations on this server. In-game public chat is the intended social channel.

## Configuration
See [bot/.env.example](bot/.env.example) and [paper-plugin/src/main/resources/config.yml](paper-plugin/src/main/resources/config.yml). Set `BOT_OWNER` to your Minecraft username to restrict PvP requests to you.

## Safety and limitations
- Run on a test server first and back up your world.
- The model chooses only from a strict action allowlist; actions are implemented in code rather than arbitrary shell or server-console access.
- Never put your API key in Git. Keep `.env` private.
- Mineflayer pathfinding, crafting, combat, and building are best-effort and depend on terrain, permissions, server plugins, recipes, and inventory.
- The bot has role-play imperfections such as hesitation, second-guessing a resource estimate, taking a detour, and pausing to re-plan. Placement failures are reported and can be revisited; it does not intentionally damage completed builds.
- PvP must comply with your server rules and other players' consent. Consider enabling it only in a designated arena.
- House building is procedural but bounded to a set of architectural patterns, not unrestricted architectural creativity. It may leave gaps if blocks cannot be placed. The recursive crafting planner covers Mineflayer's crafting-table recipe catalogue; it does not yet automate every furnace, brewing, smithing, or other workstation process.
- This is an autonomous game agent, not a human. It can make mistakes and should not be given operator privileges.
- Do not use cracked-account/offline authentication on public servers.

## Verify locally
```bash
cd bot && npm install && npm test
cd ../paper-plugin && mvn -B clean verify
```
GitHub Actions runs both checks on pushes and pull requests. CI checks compilation and tests; a live test still requires a real Minecraft server and an authenticated bot account.
