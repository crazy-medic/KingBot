const { EmbedBuilder } = require("discord.js");

module.exports = {
    name: 'user',
    description: "Returns the user's username and ID.",
    execute(message, args) {
        const uEmbed = new EmbedBuilder()
            .setColor("#ff0000")
            .setThumbnail(message.author.displayAvatarURL())
            .addFields(
                { name: "Your username", value: message.author.username, inline: true },
                { name: "Your ID", value: message.author.id, inline: true },
                { name: "Current server", value: message.guild.name },
                { name: "You joined", value: message.member.joinedAt.toDateString() }
            );

        message.reply({ embeds: [uEmbed] });
        console.log(`User info retrieved by ${message.author.username} in guild ${message.guild.name}`);
    }
};