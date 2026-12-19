const { EmbedBuilder } = require("discord.js");
const Functs = require("../functions");

module.exports = {
  name: "affinity",
  description: "Calculates the love index with the tagged person!",
  async execute(bot, message, args) {
    // Pass args[1] since args[0] is "affinity"
    let person = Functs.getMember(message, args[1]);

    if (!person || message.author.id === person.id) {
      const members = message.guild.members.cache.filter(m => m.id !== message.author.id);
      person = members.random();
    }

    const love = Math.random() * 100;
    const affinity = Math.floor(love / 10);
    const loveLevel = "💖".repeat(affinity) + "💔".repeat(10 - affinity);

    const embed = new EmbedBuilder()
      .setColor("#ff0000")
      .setThumbnail(person.user.displayAvatarURL())
      .addFields({
        name: `☁️ ${person.displayName} loves ${message.member.displayName} this much:`,
        value: `💟 ${Math.floor(love)}%\n\n${loveLevel}`
      });

    await message.channel.send({ embeds: [embed] });
  }
};
