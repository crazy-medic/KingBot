// commands/weather.js
const weather = require("weather-js");
const { EmbedBuilder } = require("discord.js");

module.exports = {
  name: "weather",
  description: "Returns local weather conditions.",
  async execute(message, args) {
    if (!args[1]) return message.reply("Please provide a city name.");

    const city = args.slice(1).join(" ");
    weather.find({ search: city, degreeType: "C" }, function (err, result) {
      if (err) return message.channel.send(`Error: ${err}`);
      if (!result || result.length === 0) return message.channel.send("Invalid location.");

      const current = result[0].current;
      const location = result[0].location;

      const wEmbed = new EmbedBuilder()
        .setTitle(`Weather info for ${city}`)
        .setColor("Random")
        .setDescription(`**${current.skytext}**`)
        .setThumbnail(current.imageUrl)
        .addFields(
          { name: 'Time-Zone', value: `UTC${location.timezone}`, inline: true },
          { name: 'Temperature', value: `${current.temperature}°C`, inline: true },
          { name: 'Feels like', value: `${current.feelslike}°C`, inline: true },
          { name: 'Wind speeds', value: current.winddisplay, inline: true },
          { name: 'Humidity', value: `${current.humidity}%`, inline: true }
        );

      message.channel.send({ embeds: [wEmbed] });
    });
  }
};
