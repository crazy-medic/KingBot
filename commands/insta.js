const { EmbedBuilder } = require("discord.js");
const { stripIndents } = require("common-tags");

module.exports = {
  name: "insta",
  description: "Displays Instagram stats of the tagged user.",
  async execute(bot, message, args) {
    const name = args.slice(1).join(" ").trim();

    if (!name) {
      return message.channel.send("You didn't tag anyone!!").then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
    }

    try {
      const url = `https://instagram.com{encodeURIComponent(name)}/?__a=1&__d=dis`;
      const res = await fetch(url);
      const data = await res.json();

      if (!data.graphql?.user?.username) {
        return message.channel.send("Could not find that account!").then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
      }

      const account = data.graphql.user;

      const iEmbed = new EmbedBuilder()
        .setColor("Random")
        .setTitle(account.full_name || account.username)
        .setURL(account.external_url || `https://instagram.com{account.username}`)
        .setThumbnail(account.profile_pic_url_hd)
        .addFields({
          name: "Profile Information",
          value: stripIndents`
            **Username:** ${account.username}
            **Full name:** ${account.full_name || "N/A"}
            **Biography:** ${account.biography || "None"}
            **Posts:** ${account.edge_owner_to_timeline_media?.count || 0}
            **Followers:** ${account.edge_followed_by?.count || 0}
            **Following:** ${account.edge_follow?.count || 0}
            **Private?:** ${account.is_private ? "Yes 🔐" : "No 🔓"}`
        });

      await message.channel.send({ embeds: [iEmbed] });
      console.log(`Insta search done by ${message.author.username} in guild ${message.guild.name}`);
    } catch (err) {
      console.error(err);
      message.channel.send("Error fetching Instagram profile.");
    }
  }
};
