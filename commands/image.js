const cheerio = require("cheerio");

module.exports = {
  name: 'image',
  description: 'Returns a random image from Google (via Dogpile).',
  async execute(message, args) {
    const query = args.slice(1).join(" ");
    if (!query) return message.reply("Please provide a search term!");

    const url = `https://dogpile.com{encodeURIComponent(query)}`;

    try {
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Accept": "text/html",
          "User-Agent": "Mozilla/5.0"
        }
      });

      const body = await res.text();
      const $ = cheerio.load(body);

      const links = $(".image a.link");
      const urls = Array.from({ length: links.length }, (_, i) => links.eq(i).attr("href")).filter(Boolean);

      if (!urls.length) return message.reply("No images found.");

      const randomImage = urls[Math.floor(Math.random() * urls.length)];
      await message.channel.send(randomImage);

      console.log(`Image sent to ${message.author.username} in guild ${message.guild.name}`);
    } catch (err) {
      console.error(err);
      message.reply("Error fetching image.");
    }
  }
};
