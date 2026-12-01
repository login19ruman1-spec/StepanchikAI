#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "Сервер: 213.152.43.66:25635"
read -r -p "Email Microsoft-аккаунта Minecraft Java (профиль должен называться Stepanchik225): " MC_USERNAME
if [ -z "$MC_USERNAME" ]; then echo "Email обязателен."; exit 1; fi
read -r -p "Твой игровой ник (для разрешения дуэлей, можно пропустить): " BOT_OWNER
export MC_USERNAME BOT_OWNER
export MC_HOST=213.152.43.66 MC_PORT=25635 MC_VERSION=1.21.4 MC_AUTH=microsoft BOT_NAME=Stepanchik225
npm install
npm start
