const { EmbedBuilder } = require("discord.js");
let xp = require("../Storage/xp.json");

module.exports = {
  name: "level",
  description: "Returns the current level and XP of the member.",
  async execute(bot, message, args) {
    const checkUser = message.mentions.members.first() || message.guild.members.cache.get(args[1]) || message.member;

    // Ensure the checked user has an XP record so it never crashes
    if (!xp[checkUser.id + message.guild.id]) {
      xp[checkUser.id + message.guild.id] = { xp: 0, level: 1 };
    }

    const curXp = xp[checkUser.id + message.guild.id].xp;
    const curLvl = xp[checkUser.id + message.guild.id].level;
    const nxtLvl = curLvl * 300;
    const difXp = nxtLvl - curXp;

    const lvlEmbed = new EmbedBuilder()
      .setAuthor({ name: checkUser.displayName, iconURL: checkUser.displayAvatarURL() })
      .setColor(0xedcf0e)
      .addFields(
        { name: "Level", value: `${curLvl}`, inline: true },
        { name: "XP", value: `${curXp}`, inline: true }
      )
      .setFooter({ text: `${difXp} XP till next level!`, iconURL: checkUser.displayAvatarURL() });

    await message.channel.send({ embeds: [lvlEmbed] });

    if (checkUser.id === message.author.id) {
      console.log(`Level checked by ${message.author.username} in guild ${message.guild.name}`);
    } else {
      console.log(`Level checked by ${message.author.username} of ${checkUser.displayName} in guild ${message.guild.name}`);
    }
  }
};
