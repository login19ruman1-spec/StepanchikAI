package ru.stepanchik.ai;

import org.bukkit.Bukkit;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerLoginEvent;
import org.bukkit.plugin.java.JavaPlugin;

public final class StepanchikPlugin extends JavaPlugin implements Listener {
    private volatile boolean botAllowed;
    private String botName;

    @Override public void onEnable() {
        saveDefaultConfig();
        loadSettings();
        getServer().getPluginManager().registerEvents(this, this);
        getLogger().info("StepanchikAI companion bridge enabled. Real Mineflayer client runs separately.");
    }

    private void loadSettings() {
        reloadConfig();
        botAllowed = getConfig().getBoolean("bot-allowed", true);
        botName = getConfig().getString("bot-name", "Stepanchik225");
    }

    @EventHandler
    public void onPlayerLogin(PlayerLoginEvent event) {
        if (event.getPlayer().getName().equalsIgnoreCase(botName) && !botAllowed) {
            event.disallow(PlayerLoginEvent.Result.KICK_OTHER, net.kyori.adventure.text.Component.text("Stepanchik225 is currently disabled by the server."));
        }
    }

    @Override public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!sender.hasPermission("stepanchik.admin")) {
            sender.sendMessage("§cНедостаточно прав.");
            return true;
        }
        if (args.length == 0 || args[0].equalsIgnoreCase("status")) {
            sender.sendMessage("§bStepanchik225 §7разрешён: " + (botAllowed ? "§aда" : "§cнет"));
            sender.sendMessage("§7Настоящий клиент Mineflayer запускается отдельно из папки bot/.");
            return true;
        }
        switch (args[0].toLowerCase()) {
            case "allow" -> { getConfig().set("bot-allowed", true); saveConfig(); loadSettings(); sender.sendMessage("§aБоту разрешено подключение."); }
            case "deny" -> {
                getConfig().set("bot-allowed", false); saveConfig(); loadSettings();
                var online = Bukkit.getPlayerExact(botName);
                if (online != null) online.kick(net.kyori.adventure.text.Component.text("Stepanchik225 отключён администратором."));
                sender.sendMessage("§cБоту запрещено подключение, текущая сессия завершена.");
            }
            case "reload" -> { loadSettings(); sender.sendMessage("§aКонфигурация загружена."); }
            default -> sender.sendMessage("§e/stepanchik status|allow|deny|reload");
        }
        return true;
    }
}
