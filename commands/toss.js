const { EmbedBuilder } = require("discord.js");
const Functs = require("../functions");

const sides = ["👍", "👎"];

module.exports = {
  name: 'toss',
  description: 'Tosses a coin for heads/tails.',
  async execute(bot, message, args) {
    if (!args[1]) {
      const tossResult = Math.floor(Math.random() * 2) + 1;
      const face = tossResult === 1 ? 'heads' : 'tails';

      const tEmbed = new EmbedBuilder()
        .setColor("Random")
        .setTitle("Coin Toss")
        .addFields({ name: "Tossed coin landed on", value: face })
        .setTimestamp();

      console.log(`Coin tossed by ${message.author.username} in guild ${message.guild.name} landed on ${face}`);
      return message.channel.send({ embeds: [tEmbed] });
    } else {
      let person = Functs.getMember(message, args[1]);
      if (!person || message.author.id === person.id) {
        person = message.guild.members.cache.filter(m => m.id !== message.author.id).random();
      }

      const tEmbed = new EmbedBuilder()
        .setColor("#ffffff")
        .setFooter({ text: message.guild?.members.me?.displayName || bot.user.username, iconURL: bot.user.displayAvatarURL() })
        .setDescription("Add a reaction to one of these emojis to toss the coin!")
        .setTimestamp();

      const m = await message.channel.send({ embeds: [tEmbed] });
      const reacted = await Functs.promptMessage(m, message.author, 30, sides);

      if (!reacted) {
        await m.reactions.removeAll().catch(() => {});
        return m.edit({ embeds: [tEmbed.setDescription("Coin toss timed out!")] });
      }

      const botChoice = sides[Math.floor(Math.random() * sides.length)];
      const result = getResult(reacted, botChoice);

      await m.reactions.removeAll().catch(() => {});

      tEmbed
        .setDescription(null)
        .addFields({ name: result, value: `${reacted} vs ${botChoice}` });

      await m.edit({ embeds: [tEmbed] });

      console.log(`Coin tossed by ${message.author.username} against ${person.user.username} in guild ${message.guild.name} ended up in ${result}`);

      function getResult(me, botChoice) {
        if ((me === "👍" && botChoice === "👎") || (me === "👎" && botChoice === "👍")) return "You Lost!";
        else return "You Won!";
      }
    }
  }
};
