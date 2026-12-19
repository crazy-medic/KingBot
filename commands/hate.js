module.exports = {
    name: 'hate',
    description: 'Responds to the hate from the user.',
    async execute(message, args){
        await message.reply('Oh boy, I didn’t expect that from you!!!');
    }
};