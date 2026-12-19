module.exports = {
    name: 'love',
    description: 'Responds to the love from the user.',
    async execute(message, args) {
        const responses = [
            "I love you too!",
            "Aw thanks!",
            "Geez, you love a machine, that’s weird man...",
            "I hate you though!"
        ];

        const randIndex = Math.floor(Math.random() * responses.length);
        await message.reply(responses[randIndex]);
    }
};