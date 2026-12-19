const { EmbedBuilder } = require("discord.js");
let coins = require("../Storage/coins.json");

module.exports = {
  name: "balance",
  description: "Returns the coin balance of the member.",
  async execute(bot, message, args) {
    // Ensure user has a coin record
    if (!coins[message.author.id + message.guild.id]) {
      coins[message.author.id + message.guild.id] = { money: 0 };
    }

    // Determine which user to check (args[1] since args[0] is "balance")
    const checkUser = message.mentions.members.first() || message.guild.members.cache.get(args[1]) || message.member;

    const money = coins[checkUser.id + message.guild.id]?.money || 0;

    // Build the embed
    const balEmbed = new EmbedBuilder()
      .setTitle("Bank Balance!")
      .setAuthor({ name: checkUser.user.username, iconURL: checkUser.user.displayAvatarURL() })
      .setColor("Random")
      .addFields({ name: "Money", value: `${money}`, inline: true });

    // Send the embed
    await message.channel.send({ embeds: [balEmbed] });

    console.log(`Coins checked by ${message.author.username} of ${checkUser.user.username} in guild ${message.guild.name}`);
  }
};
