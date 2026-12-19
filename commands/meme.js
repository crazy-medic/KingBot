// commands/meme.js
const { EmbedBuilder } = require("discord.js");

module.exports = {
  name: "meme",
  description: "Fetches a random SFW meme from Reddit.",
  async execute(message, args) {
    const sub = args[1] ? args[1].replace(/[^a-zA-Z0-9_]/g, "") : "";
    const apiHost = ["meme-api", "com"].join(".");
    const endpoint = sub
      ? `https://${apiHost}/gimme/${encodeURIComponent(sub)}`
      : `https://${apiHost}/gimme`;

    try {
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) {
        return message.tempReply(`❌ Could not fetch a meme${sub ? ` from **r/${sub}**` : ""}.`);
      }

      const data = await res.json();
      if (!data || !data.url || data.nsfw) {
        return message.tempReply("❌ No SFW meme found right now. Try again!");
      }

      const memeEmbed = new EmbedBuilder()
        .setTitle(data.title || "Random Meme")
        .setURL(data.postLink || null)
        .setColor("Random")
        .setImage(data.url)
        .setFooter({ text: `r/${data.subreddit} • 👍 ${data.ups ?? 0} • Auto-closes in 25s` });

      return message.tempReply({ embeds: [memeEmbed] }, 25000);
    } catch (err) {
      console.error("[MEME] Fetch error:", err.message);
      return message.tempReply("❌ Failed to fetch a meme right now.");
    }
  },
};
