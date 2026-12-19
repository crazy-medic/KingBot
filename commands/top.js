// commands/top.js
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const coins = require("../Storage/coins.json");
const xp = require("../Storage/xp.json");

function buildLeaderboardPayload(guild, mode = "coins") {
  const guildId = guild.id;
  const entries = [];

  if (mode === "coins") {
    for (const [key, val] of Object.entries(coins)) {
      if (key.endsWith(guildId)) {
        const userId = key.slice(0, key.length - guildId.length);
        entries.push({ userId, value: val.money || 0 });
      }
    }
  } else {
    for (const [key, val] of Object.entries(xp)) {
      if (key.endsWith(guildId)) {
        const userId = key.slice(0, key.length - guildId.length);
        entries.push({ userId, level: val.level || 1, xp: val.xp || 0, value: val.xp || 0 });
      }
    }
  }

  entries.sort((a, b) => b.value - a.value);
  const top10 = entries.slice(0, 10);

  const medals = ["🥇", "🥈", "🥉"];
  const lines = top10.length > 0
    ? top10.map((entry, idx) => {
        const prefix = medals[idx] || `**#${idx + 1}**`;
        const stat = mode === "coins"
          ? `**${entry.value.toLocaleString()}** 💰`
          : `Level **${entry.level}** (${entry.xp.toLocaleString()} XP)`;
        return `${prefix} <@${entry.userId}> — ${stat}`;
      }).join("\n")
    : "No data recorded in this server yet!";

  const embed = new EmbedBuilder()
    .setTitle(mode === "coins" ? `💰 ${guild.name} — Richest Members` : `⭐ ${guild.name} — Highest Levels`)
    .setColor(mode === "coins" ? "#F1C40F" : "#9B59B6")
    .setDescription(lines)
    .setFooter({ text: "Auto-closes in 30s • Switch tabs below" })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("lb_coins")
      .setLabel("Richest")
      .setEmoji("💰")
      .setStyle(mode === "coins" ? ButtonStyle.Primary : ButtonStyle.Secondary)
      .setDisabled(mode === "coins"),
    new ButtonBuilder()
      .setCustomId("lb_xp")
      .setLabel("Top XP")
      .setEmoji("⭐")
      .setStyle(mode === "xp" ? ButtonStyle.Primary : ButtonStyle.Secondary)
      .setDisabled(mode === "xp")
  );

  return { embeds: [embed], components: [row] };
}

module.exports = {
  name: "top",
  description: "Displays the server Coins & XP leaderboard.",
  buildLeaderboardPayload,
  async execute(message, args) {
    const mode = args[1]?.toLowerCase() === "xp" || args[1]?.toLowerCase() === "level" ? "xp" : "coins";
    const payload = buildLeaderboardPayload(message.guild, mode);
    return message.tempReply(payload, 30000);
  },
};
