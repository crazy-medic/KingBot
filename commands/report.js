const { EmbedBuilder } = require('discord.js');

module.exports = {
  name: 'report',
  description: 'Allows reporting users for things.',
  async execute(message, args) {
    const rUser = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
    if (!rUser) return message.channel.send("Mention a user to report!");

    const rReason = args.slice(2).join(" ");
    if (!rReason) return message.channel.send("Please provide a reason for the report.");

    const reportEmbed = new EmbedBuilder()
      .setTitle("~Report!~")
      .setColor(0xFF0000)
      .addFields(
        { name: "Reported User", value: `${rUser} (ID: ${rUser.id})`, inline: false },
        { name: "Reported By", value: `${message.author} (ID: ${message.author.id})`, inline: false },
        { name: "Reported In Channel", value: `${message.channel}`, inline: false },
        { name: "Time of Report", value: `${message.createdAt}`, inline: false },
        { name: "Reason", value: rReason, inline: false }
      );

    const reportsChannel = message.guild.channels.cache.find(ch => ch.name === "incidents");
    if (!reportsChannel) return message.channel.send("Couldn't find the channel for listing reports!");

    await message.delete().catch(() => {});
    await reportsChannel.send({ embeds: [reportEmbed] });

    console.log(`Report used by ${message.author.username} in guild ${message.guild.name}`);
  }
};
