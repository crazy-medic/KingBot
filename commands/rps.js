// commands/rps.js
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

const CHOICES = {
  rock: { label: "Rock", emoji: "🪨" },
  paper: { label: "Paper", emoji: "📄" },
  scissors: { label: "Scissors", emoji: "✂️" },
};

function buildRpsRow(disabled = false) {
  return new ActionRowBuilder().addComponents(
    Object.entries(CHOICES).map(([key, item]) =>
      new ButtonBuilder()
        .setCustomId(`rps_${key}`)
        .setLabel(item.label)
        .setEmoji(item.emoji)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled)
    )
  );
}

module.exports = {
  name: "rps",
  description: "Play Rock, Paper, Scissors against KingBot using instant buttons.",
  async execute(bot, message, args) {
    const promptEmbed = new EmbedBuilder()
      .setTitle("Rock, Paper, Scissors 🎮")
      .setColor("#edcf0e")
      .setDescription("Pick **Rock**, **Paper**, or **Scissors** below to play!")
      .setFooter({ text: "KingBot • Active for 5m" })
      .setTimestamp();

    const promptMsg = await message.channel.send({
      embeds: [promptEmbed],
      components: [buildRpsRow(false)],
    });

    let resultMsg = null;
    const score = { wins: 0, losses: 0, ties: 0 };

    const collector = promptMsg.createMessageComponentCollector({
      filter: (i) => i.user.id === message.author.id && i.customId.startsWith("rps_"),
      time: 5 * 60 * 1000,
    });

    collector.on("collect", async (interaction) => {
      const userKey = interaction.customId.split("_")[1];
      const keys = Object.keys(CHOICES);
      const botKey = keys[Math.floor(Math.random() * keys.length)];

      const userPick = CHOICES[userKey];
      const botPick = CHOICES[botKey];

      let outcome = "";
      let color = "#3498DB";

      if (userKey === botKey) {
        outcome = "🤝 **It's a Tie!**";
        color = "#95A5A6";
        score.ties++;
      } else if (
        (userKey === "rock" && botKey === "scissors") ||
        (userKey === "paper" && botKey === "rock") ||
        (userKey === "scissors" && botKey === "paper")
      ) {
        outcome = "🎉 **You Win!**";
        color = "#2ECC71";
        score.wins++;
      } else {
        outcome = "🤖 **KingBot Wins!**";
        color = "#E74C3C";
        score.losses++;
      }

      const resultEmbed = new EmbedBuilder()
        .setTitle("Rock, Paper, Scissors — Result")
        .setColor(color)
        .addFields(
          { name: "Your Choice", value: `${userPick.emoji} ${userPick.label}`, inline: true },
          { name: "KingBot's Choice", value: `${botPick.emoji} ${botPick.label}`, inline: true },
          { name: "Outcome", value: outcome, inline: false }
        )
        .setFooter({ text: `Session Score • Wins: ${score.wins} | Losses: ${score.losses} | Ties: ${score.ties}` })
        .setTimestamp();

      await interaction.deferUpdate();

      if (!resultMsg) {
        resultMsg = await message.channel.send({ embeds: [resultEmbed] });
      } else {
        await resultMsg.edit({ embeds: [resultEmbed] }).catch(() => {});
      }
    });

    collector.on("end", async () => {
      await promptMsg.edit({ components: [buildRpsRow(true)] }).catch(() => {});
    });
  },
};
