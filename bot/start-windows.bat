@echo off
chcp 65001 >nul
title Stepanchik225 - запуск
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Не найден Node.js 20 или новее. Установи Node.js LTS и запусти файл снова.
  pause
  exit /b 1
)

echo.
echo === Первый запуск Степанчика ===
echo Сервер: 213.152.43.66:25635
echo.
set /p MC_USERNAME=Введи email Microsoft-аккаунта Minecraft Java (ник профиля должен быть Stepanchik225): 
if "%MC_USERNAME%"=="" (
  echo Email обязателен для Microsoft-авторизации.
  pause
  exit /b 1
)
set /p BOT_OWNER=Введи свой игровой ник (для разрешения дуэлей, можно пропустить): 

set MC_HOST=213.152.43.66
set MC_PORT=25635
set MC_VERSION=1.21.4
set MC_AUTH=microsoft
set BOT_NAME=Stepanchik225
set THINK_INTERVAL_SECONDS=30

echo.
echo Устанавливаю зависимости...
call npm install
if errorlevel 1 (
  echo Не удалось установить зависимости.
  pause
  exit /b 1
)

echo.
echo Запускаю Stepanchik225. При первом входе Microsoft покажет код авторизации.
echo Не закрывай это окно, пока бот должен быть на сервере.
call npm start
echo.
echo Бот остановлен. Нажми любую клавишу для выхода.
pause >nul
