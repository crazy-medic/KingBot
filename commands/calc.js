const { EmbedBuilder } = require("discord.js");

module.exports = {
    name: 'calc',
    description: "Performs basic math functions - (+, -, *, / & %)",
    async execute(bot, message, args) {

        const val1 = parseFloat(args[2]);
        const val2 = parseFloat(args[3]);

        if (isNaN(val1) || isNaN(val2)) {
            return message.reply("Please provide two valid numbers.");
        }

        let result = 0;
        let operation = '';

        switch (args[1].toLowerCase()) {
            case 'add':
                result = val1 + val2;
                operation = "Addition";
                break;
            case 'sub':
                result = val1 - val2;
                operation = "Subtraction";
                break;
            case 'multiply':
                result = val1 * val2;
                operation = "Multiplication";
                break;
            case 'divide':
                if (val2 === 0) return message.reply("Cannot divide by zero!");
                result = val1 / val2;
                operation = "Division";
                break;
            case 'mod':
                if (val2 === 0) return message.reply("Cannot perform modulus by zero!");
                result = val1 % val2;
                operation = "Modulus";
                break;
            default:
                return message.reply("Invalid operation! Use add, sub, multiply, divide, or mod.");
        }

        console.log(`${operation}: ${result}`);

        const resEmbed = new EmbedBuilder()
            .setTitle("Basic Calculator")
            .setColor("Random")
            .addFields(
                { name: "Operation", value: operation, inline: true },
                { name: `Between ${val1} and ${val2}`, value: `${result}`, inline: true }
            );

        return message.channel.send({ embeds: [resEmbed] });
    }
};
