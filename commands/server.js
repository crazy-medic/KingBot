const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'server',
    description: 'Displays the server information.',
    execute(message, args) {
        const sIcon = message.guild.iconURL();
        const sEmbed = new EmbedBuilder()
            .setTitle("Server Information")
            .setColor(0x0000FF)
            .setThumbnail(sIcon)
            .addFields(
                { name: "Server name", value: message.guild.name, inline: true },
                { name: "Created on", value: `${message.guild.createdAt}`, inline: true },
                { name: "You joined", value: `${message.member.joinedAt}`, inline: true },
                { name: "Total Members", value: `${message.guild.memberCount}`, inline: true }
            )
            .setFooter({ text: "Have fun while you stay!" });

        console.log(`Server info retrieved by ${message.author.username} in guild ${message.guild.name}`);
        return message.channel.send({ embeds: [sEmbed] });
    }
};