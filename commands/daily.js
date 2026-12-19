const { EmbedBuilder } = require("discord.js");
const moment = require("moment");
const fs = require("fs");
const path = require("path");
let coins = require("../Storage/coins.json");

module.exports = {
  name: "daily",
  description: "Adds the daily coins to the member's bank.",
  async execute(bot, message, args) {
    const userId = message.author.id + message.guild.id;

    // Initialize user if not present
    if (!coins[userId]) {
      coins[userId] = { money: 0, daily: "Not Collected" };
    }

    const lvlUser = message.mentions.members.first() || message.guild.members.cache.get(args[1]);

    // Helper to add coins and persist to coins.json
    const saveCoins = () => {
      fs.writeFileSync(
        path.join(__dirname, "../Storage/coins.json"),
        JSON.stringify(coins, null, 2)
      );
    };

    const addcoins = (uid, amount) => {
      if (!coins[uid]) coins[uid] = { money: 0, daily: "Not Collected" };
      coins[uid].money += amount;
    };

    if (!lvlUser || lvlUser.id === message.author.id) {
      // Self daily
      if (coins[userId].daily !== moment().format('L')) {
        addcoins(userId, 1000);
        coins[userId].daily = moment().format('L');
        saveCoins();

        const dEmbed = new EmbedBuilder()
          .setTitle("Daily Collection")
          .setColor("Random")
          .setDescription("Money Added to your account: 1000 💰");

        await message.channel.send({ embeds: [dEmbed] });
        console.log(`Daily coins added by ${message.author.username} in guild ${message.guild.name}!`);
      } else {
        const dEmbed2 = new EmbedBuilder()
          .setTitle("Daily Collection")
          .setColor("Random")
          .setDescription("You have already collected the daily for today!")
          .addFields({ name: "You can collect again in", value: moment().endOf('day').fromNow() });

        await message.channel.send({ embeds: [dEmbed2] });
      }
    } else {
      // Donating daily to another user
      if (coins[userId].daily !== moment().format('L')) {
        const ranBonus = Math.floor(Math.random() * 500) + 1;

        addcoins(lvlUser.id + message.guild.id, 1000 + ranBonus);
        coins[userId].daily = moment().format('L');
        saveCoins();

        const dEmbed3 = new EmbedBuilder()
          .setTitle("Daily Collection")
          .setColor("Random")
          .setDescription(`Money added to ${lvlUser.displayName}'s account: 1000 💰\nBONUS: ${ranBonus} coins!`);

        await message.channel.send({ embeds: [dEmbed3] });
        console.log(`Daily coins donated by ${message.author.username} to ${lvlUser.displayName} in guild ${message.guild.name}!`);
      } else {
        const dEmbed4 = new EmbedBuilder()
          .setTitle("Daily Collection")
          .setColor("Random")
          .setDescription("You have already collected the daily for today!")
          .addFields({ name: "You can collect again in", value: moment().endOf('day').fromNow() });

        await message.channel.send({ embeds: [dEmbed4] });
      }
    }
  }
};
