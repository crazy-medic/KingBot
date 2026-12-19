// commands/droll.js
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

function buildDiceRow(disabled = false) {
  return new ActionRowBuilder().addComponents(
    [1, 2, 3, 4, 5].map((num) =>
      new ButtonBuilder()
        .setCustomId(`droll_${num}`)
        .setLabel(`${num}`)
        .setEmoji("🎲")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled)
    )
  );
}

module.exports = {
  name: "droll",
  description: "Rolls 1 to 5 dice using instant interactive buttons.",
  async execute(bot, message, args) {
    const promptEmbed = new EmbedBuilder()
      .setColor("#2ECC71")
      .setDescription("Click a button below to select the number of dice to roll!")
      .setFooter({ text: "KingBot • Active for 5m" })
      .setTimestamp();

    const promptMsg = await message.channel.send({
      embeds: [promptEmbed],
      components: [buildDiceRow(false)],
    });

    let resultMsg = null;

    const collector = promptMsg.createMessageComponentCollector({
      filter: (i) => i.user.id === message.author.id && i.customId.startsWith("droll_"),
      time: 5 * 60 * 1000,
    });

    collector.on("collect", async (interaction) => {
      const count = parseInt(interaction.customId.split("_")[1], 10);
      const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1);
      const total = rolls.reduce((a, b) => a + b, 0);

      const resultEmbed = new EmbedBuilder()
        .setTitle("Dice Roll 🎲")
        .setColor("#3498DB")
        .addFields({
          name: `Rolled ${count} ${count === 1 ? "dice" : "dices"}`,
          value: count > 1 ? `${rolls.join(", ")} (Total: **${total}**)` : `**${rolls[0]}**`,
        })
        .setTimestamp();

      await interaction.deferUpdate();

      if (!resultMsg) {
        resultMsg = await message.channel.send({ embeds: [resultEmbed] });
      } else {
        await resultMsg.edit({ embeds: [resultEmbed] }).catch(() => {});
      }
    });

    collector.on("end", async () => {
      await promptMsg.edit({ components: [buildDiceRow(true)] }).catch(() => {});
    });
  },
};
