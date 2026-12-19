const { EmbedBuilder } = require("discord.js");
const { version } = require("../package.json");

module.exports = {
  name: 'botinfo',
  description: 'Returns information on the bot',
  execute(bot, message, args) {
    const bIcon = bot.user.displayAvatarURL();

    const embed = new EmbedBuilder()
      .setTitle("Bot Information!")
      .setColor("#00ff0f")
      .setThumbnail(bIcon)
      .addFields(
        { name: "Bot name:", value: bot.user.username, inline: true },
        { name: "Developed by", value: "Vineeth Achuthan with Discord Tag: vineethtv001#9889", inline: true },
        { name: "Created on:", value: bot.user.createdAt.toDateString(), inline: true },
        { name: "Version", value: `v${version}`, inline: true },
      )
      .setFooter({ text: "You can add me using my ID on Discord" });

    console.log(`Bot info retrieved by ${message.author.username} in guild ${message.guild.name}`);
    return message.channel.send({ embeds: [embed] });
  }
};
