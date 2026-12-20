// commands/help.js
const { EmbedBuilder } = require("discord.js");
const { saveHelpMessageRef } = require("../stream_local_songs");

module.exports = {
  name: "help",
  description: "Shows all available commands and their usage.",
  async execute(message, args) {
    const helpEmbed = new EmbedBuilder()
      .setTitle("Help")
      .setColor("#edcf0e")
      .setDescription("All the commands available with the bot with their Aliases (command):")
      .addFields(
        {
          name: "Fun",
          value: [
            "8Ball (8ball question)",
            "Coin Toss (toss / toss @user)",
            "Dice Roll (droll)",
            "Hate (hate)",
            "Hello or Hi (hi/hello)",
            "Image (image category)",
            "Love (love)",
            "Meme (meme / meme sub)",
            "Rock Paper Scissors (rps)",
          ].join("\n"),
          inline: true,
        },
        {
          name: "Admin",
          value: [
            "Ban (ban @user reason)",
            "Clear Chat (clear amt)",
            "Reminder (remind hrs topic)",
            "Report (report @user reason)",
          ].join("\n"),
          inline: true,
        },
        {
          name: "Social",
          value: [
            "Instagram Search (insta username)",
            "Leaderboard (top / top xp)",
            "Love Affinity (affinity @user)",
            "User Level (level)",
          ].join("\n"),
          inline: true,
        },
        {
          name: "Radio",
          value: [
            "Now Playing (radio np)",
            "Request Next (radio request song)",
            "Skip Track (radio skip)",
            "Start Radio (radio start)",
            "Stop Radio (radio stop)",
            "Volume (vol/volume 0-100)",
          ].join("\n"),
          inline: true,
        },
        {
          name: "Server",
          value: [
            "Botinfo (bot)",
            "Developer Page (devfbpage)",
            "Homeserver Stats (sysinfo)",
            "Ping (ping)",
            "Serverinfo (server)",
            "Uptime Stats (serverstats/stats)",
            "Userinfo (user)",
            "Version (version)",
            "Weather (weather city)",
          ].join("\n"),
          inline: true,
        },
        {
          name: "Economy",
          value: [
            "Balance (balance/bal)",
            "Daily (daily)",
            "Pay / Coin (coin/pay @user amt)",
          ].join("\n"),
          inline: true,
        },
        {
          name: "Basic Calculator",
          value: "Calculate (calc operation val1 val2)",
          inline: false,
        }
      )
      .setTimestamp();

    // Delete user's "kb*help" trigger message after 3s so the Help card sits cleanly at the top
    setTimeout(() => message.delete().catch(() => {}), 3000);

    const sent = await message.channel.send({ embeds: [helpEmbed] });
    saveHelpMessageRef(message.guild.id, sent.channel.id, sent.id);
    return sent;
  },
};
