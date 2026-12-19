// commands/clear.js
const { PermissionFlagsBits } = require("discord.js");
const fs = require("fs");
const path = require("path");

function getSavedRadioMessageId(guildId) {
  try {
    const file = path.join(__dirname, "../Storage/radio_msg.json");
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf8") || "{}");
    return data[guildId]?.messageId || null;
  } catch (_) {
    return null;
  }
}

module.exports = {
  name: "clear",
  description: "Deletes the last 99 messages (or a specified amount) while keeping the Radio card intact.",
  async execute(bot, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return message.tempReply("❌ You don't have permission to manage messages!");
    }

    // Default to 99 messages if no number is provided (e.g., plain kb*clear)
    let amount = args[1] ? parseInt(args[1], 10) : 99;
    if (isNaN(amount) || amount < 1) {
      return message.tempReply("Please provide a valid number between **1** and **99**.");
    }
    if (amount > 99) amount = 99;

    try {
      // Fetch up to 100 messages (command message + up to 99 previous messages)
      const fetched = await message.channel.messages.fetch({ limit: amount + 1 });
      const radioMsgId = getSavedRadioMessageId(message.guild.id);

      // Keep the active Radio player card safe from accidental clearing
      const toDelete = fetched.filter((m) => m.id !== radioMsgId);

      const deleted = await message.channel.bulkDelete(toDelete, true);
      const count = Math.max(0, deleted.size - 1);

      const confirm = await message.channel.send(`🧹 Cleared **${count}** message(s).`);
      setTimeout(() => confirm.delete().catch(() => {}), 4000);
    } catch (err) {
      console.error("[CLEAR] Failed to bulk delete messages:", err.message);
      return message.tempReply("❌ Could not clear messages (Discord prevents bulk-deleting messages older than 14 days).");
    }
  },
};
