const { EmbedBuilder } = require("discord.js");
const fs = require("fs");
const path = require("path");
let coins = require("../Storage/coins.json");

module.exports = {
  name: "coin",
  description: "Transfers coins to the mentioned user",
  async execute(bot, message, args) {
    // Check args[1] for user ID since args[0] is "coin"
    const pUser = message.mentions.members.first() || message.guild.members.cache.get(args[1]);

    if (!pUser || message.author.id === pUser.id) {
      return message.reply("You can't do that!");
    }

    // Initialize coin balances if missing
    if (!coins[pUser.id + message.guild.id]) coins[pUser.id + message.guild.id] = { money: 0 };
    if (!coins[message.author.id + message.guild.id]) coins[message.author.id + message.guild.id] = { money: 0 };

    const sCoins = coins[message.author.id + message.guild.id].money;
    const pCoins = coins[pUser.id + message.guild.id].money;
    const transferAmt = parseInt(args[2], 10);

    if (isNaN(transferAmt) || transferAmt <= 0) {
      return message.reply("Please enter a valid amount to transfer.");
    }

    if (sCoins < transferAmt) {
      return message.channel.send("You don't have sufficient balance!");
    }

    // Find incidents channel BEFORE modifying balances
    const reportsChannel = message.guild.channels.cache.find(ch => ch.name === "incidents");
    if (!reportsChannel) {
      return message.channel.send("Couldn't find the channel for listing reports!");
    }

    // Update balances and save to coins.json
    coins[message.author.id + message.guild.id].money = sCoins - transferAmt;
    coins[pUser.id + message.guild.id].money = pCoins + transferAmt;

    fs.writeFileSync(
      path.join(__dirname, "../Storage/coins.json"),
      JSON.stringify(coins, null, 2)
    );

    // Build embed
    const Cembed = new EmbedBuilder()
      .setColor("Random")
      .setTitle("Bank Payment!")
      .setDescription("Transfer of coins successful.")
      .addFields(
        { name: "Paid by:", value: message.author.username, inline: true },
        { name: "Paid to:", value: pUser.displayName, inline: true },
        { name: "Paid Amount:", value: `${transferAmt}`, inline: true }
      );

    // Delete the original message and send embed
    message.delete().catch(() => {});
    await reportsChannel.send({ embeds: [Cembed] });
  }
};
