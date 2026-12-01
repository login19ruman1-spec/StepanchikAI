package ru.stepanchik.ai;

import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.plugin.java.JavaPlugin;

public final class StepanchikPlugin extends JavaPlugin {
    private boolean botAllowed;

    @Override public void onEnable() {
        saveDefaultConfig();
        botAllowed = getConfig().getBoolean("bot-allowed", true);
        getLogger().info("StepanchikAI companion bridge enabled. The real client runs separately.");
    }

    @Override public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!sender.hasPermission("stepanchik.admin")) {
            sender.sendMessage("§cНедостаточно прав.");
            return true;
        }
        if (args.length == 0 || args[0].equalsIgnoreCase("status")) {
            sender.sendMessage("§bStepanchik225 §7разрешён: " + (botAllowed ? "§aда" : "§cнет"));
            sender.sendMessage("§7Клиент Mineflayer запускается отдельно из папки bot/.");
            return true;
        }
        switch (args[0].toLowerCase()) {
            case "allow" -> { botAllowed = true; getConfig().set("bot-allowed", true); saveConfig(); sender.sendMessage("§aБоту разрешено подключение (перезапусти клиент)."); }
            case "deny" -> { botAllowed = false; getConfig().set("bot-allowed", false); saveConfig(); sender.sendMessage("§cВ конфигурации боту запрещено подключение; останови клиент вручную."); }
            case "reload" -> { reloadConfig(); botAllowed = getConfig().getBoolean("bot-allowed", true); sender.sendMessage("§aКонфигурация загружена."); }
            default -> sender.sendMessage("§e/stepanchik status|allow|deny|reload");
        }
        return true;
    }

    public boolean isBotAllowed() { return botAllowed; }
}
