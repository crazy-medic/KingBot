module.exports = {
    name: 'ping',
    description: 'Responds to ping.',
    async execute(bot, message, args) {
        const msg = await message.reply('Pinging....');
        const latency = msg.createdTimestamp - message.createdTimestamp;
        const apiLatency = Math.round(bot.ws.ping);
        await msg.edit(`Pong! 🏓\nLatency: ${latency}ms\nAPI Latency: ${apiLatency}ms`);
        console.log(`Pinged by ${message.author.username} in guild ${message.guild.name}`);
    }
};