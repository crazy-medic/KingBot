module.exports = {
    name: 'hello',
    description: 'Responds to a hello.',
    async execute(message, args) {
        const rand = Math.floor(Math.random() * 2); // 0 or 1
        const replyText = rand === 0 ? 'Hello!' : 'Hi there!';

        await message.reply(replyText);
        console.log(`Greeted ${message.author.username} in guild ${message.guild.name}`);
    }
};