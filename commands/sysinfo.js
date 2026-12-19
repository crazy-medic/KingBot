// commands/sysinfo.js
const { EmbedBuilder } = require("discord.js");
const os = require("os");
const { getAudioFilesRecursively, MUSIC_PATH } = require("../stream_local_songs");

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}

module.exports = {
  name: "sysinfo",
  description: "Displays homeserver hardware stats and music library size.",
  async execute(bot, message, args) {
    const totalMemGB = (os.totalmem() / 1024 ** 3).toFixed(1);
    const usedMemGB = ((os.totalmem() - os.freemem()) / 1024 ** 3).toFixed(1);
    const cpuModel = os.cpus()[0]?.model?.trim() || "Unknown CPU";
    const loadAvg = os.loadavg()[0].toFixed(2);
    const songCount = getAudioFilesRecursively(MUSIC_PATH).length;

    const embed = new EmbedBuilder()
      .setTitle("🖥️ Homeserver & Bot Status")
      .setColor("#2ECC71")
      .addFields(
        { name: "Host", value: `${os.hostname()} (${os.platform()} ${os.arch()})`, inline: true },
        { name: "CPU Load (1m)", value: `${loadAvg} (${os.cpus().length} cores)`, inline: true },
        { name: "RAM Usage", value: `${usedMemGB} GB / ${totalMemGB} GB`, inline: true },
        { name: "Server Uptime", value: formatUptime(os.uptime()), inline: true },
        { name: "Bot Uptime", value: formatUptime(process.uptime()), inline: true },
        { name: "Discord Ping", value: `${Math.round(bot.ws.ping)} ms`, inline: true },
        { name: "🎵 Indexed Library", value: `**${songCount.toLocaleString()}** local tracks in \`${MUSIC_PATH}\``, inline: false }
      )
      .setFooter({ text: `Node.js ${process.version}` })
      .setTimestamp();

    return message.tempReply({ embeds: [embed] }, 25000);
  },
};
