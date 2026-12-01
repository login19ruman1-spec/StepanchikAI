# StepanchikAI

Autonomous Minecraft companion for **Paper 1.21.4**. Stepanchik225 connects as a real Minecraft client (not a Citizens NPC), appears in the online player list, has its own inventory, and can chat, follow, explore, gather basic resources, craft, and build a small shelter.

## Architecture
- `paper-plugin/`: optional Paper 1.21.4 companion plugin (Java 21). Adds admin commands and a server-side allow/deny switch for the bot.
- `bot/`: real Mineflayer client (Node.js 20+) with pathfinder, OpenAI decision-making, bounded action tools, and local JSON memory.
- `.github/workflows/ci.yml`: Java and Node CI checks.

The bot is a separate client process. **Install the Paper plugin and run the bot process separately.** The bot must be allowed to join your server like any other player.

## Requirements
- Paper 1.21.4, Java 21
- Node.js 20 or 22
- OpenAI API key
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
npm start
```
For Microsoft-authenticated accounts, use Mineflayer's supported Microsoft login flow and complete the browser/device authentication when prompted. Set `MC_AUTH=microsoft` and `MC_USERNAME` to the account email. Do not share session/cache files or credentials. The bot account must own Minecraft Java Edition.

## Configuration
See [bot/.env.example](bot/.env.example) and [paper-plugin/src/main/resources/config.yml](paper-plugin/src/main/resources/config.yml).

Important variables: `MC_HOST`, `MC_PORT`, `MC_USERNAME`, `MC_AUTH`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `BOT_OWNER`.
Set `BOT_OWNER` to your Minecraft username to restrict privileged chat commands.

## Chat commands
- `Stepanchik225, follow` — follow the speaker
- `Stepanchik225, stop` — stop navigation
- `Stepanchik225, explore` — walk to a nearby safe position
- `Stepanchik225, gather wood` — collect nearby logs
- `Stepanchik225, build a shelter` — build a small shelter from carried blocks
- `Stepanchik225, <question>` — ask the AI

The bot may also initiate occasional conversation. Its actions are intentionally bounded; it does not have arbitrary shell, filesystem, console, or server-admin access.

## Safety and limitations
- Run on a test server first and back up your world.
- The model chooses only from a strict action allowlist; action parameters are validated in code.
- Never put your API key in Git. Keep `.env` private.
- Mineflayer pathfinding/building is best-effort and depends on terrain, permissions, server plugins, and available inventory.
- This is an autonomous game agent, not a human. It can make mistakes and should not be given operator privileges.
- Building currently places a modest predefined shelter; it does not yet invent arbitrary large architectural plans.
- Do not use cracked-account/offline authentication on public servers.

## Verify locally
```bash
cd bot && npm ci && npm test
cd ../paper-plugin && mvn -B clean verify
```
GitHub Actions runs both checks on pushes and pull requests.
