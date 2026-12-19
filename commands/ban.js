const { EmbedBuilder, PermissionsBitField } = require("discord.js");

module.exports = {
  name: 'ban',
  description: 'Bans a user from the server.',
  async execute(bot, message, args) {
    // Check args[1] for user ID since args[0] is "ban"
    const bUser = message.mentions.members.first() || message.guild.members.cache.get(args[1]);
    if (!bUser) return message.channel.send("Mention a user to ban!");

    // Slice from index 2 so the mentioned user isn't included in the reason
    const bReason = args.slice(2).join(" ") || "No reason provided";

    // Check permissions
    if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
      return message.channel.send("You don't have permission to ban members!").then(msg => setTimeout(() => msg.delete().catch(() => {}), 3000));
    }

    if (bUser.permissions.has(PermissionsBitField.Flags.ManageRoles) || !bUser.bannable) {
      return message.channel.send("You cannot ban that person!").then(msg => setTimeout(() => msg.delete().catch(() => {}), 3000));
    }

    // Build the embed
    const banEmbed = new EmbedBuilder()
      .setTitle("~Ban!~")
      .setColor("#FF0000")
      .addFields(
        { name: "Banned User", value: `${bUser} with ID ${bUser.id}` },
        { name: "Banned by", value: `${message.author} with ID ${message.author.id}` },
        { name: "Banned in channel", value: `${message.channel}` },
        { name: "Time of ban", value: `${new Date().toLocaleString()}` },
        { name: "Reason", value: bReason }
      );

    // Find the incidents channel
    const banChannel = message.guild.channels.cache.find(ch => ch.name === "incidents");
    if (!banChannel) return message.channel.send("Couldn't find the channel for listing reports!");

    // Ban the user
    await bUser.ban({ reason: bReason });
    await banChannel.send({ embeds: [banEmbed] });

    console.log(`${message.member.user.tag} has banned ${bUser.user.tag} in guild ${message.guild.name}`);
  }
};
