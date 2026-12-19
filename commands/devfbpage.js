module.exports = {
    name: 'devfbpage',
    description: 'Returns the webpage of the bot\'s developer',
    async execute(message, args) {
        await message.reply('https://www.facebook.com/vinevarrier');
        console.log(`Developer page linked by ${message.author.username} in guild ${message.guild.name}`);
    }
};