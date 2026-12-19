// commands/remind.js
const { EmbedBuilder } = require("discord.js");
const fs = require("fs");
const path = require("path");
const reminders = require("../Storage/reminders.json");

function saveReminders() {
  fs.writeFileSync(
    path.join(__dirname, "../Storage/reminders.json"),
    JSON.stringify(reminders, null, 2)
  );
}

function scheduleReminder(bot, userKey, entry) {
  const delay = Math.max(1000, entry.time - Date.now());
  setTimeout(async () => {
    try {
      const user = await bot.users.fetch(entry.authorId);
      if (user) {
        await user.send(`⏰ **Reminder:** ${entry.reminder}`).catch(() => {});
      }
    } catch (_) {}
    delete reminders[userKey];
    saveReminders();
  }, delay);
}

module.exports = {
  name: "remind",
  description: "Reminds the member about something after a set time.",
  scheduleReminder,
  async execute(bot, message, args) {
    const userKey = message.author.id + message.guild.id;

    if (reminders[userKey]?.reminder) {
      return message.tempReply("You already have an active reminder! Wait for it to finish first.");
    }

    const timeHours = parseFloat(args[1]);
    if (isNaN(timeHours) || timeHours <= 0 || timeHours > 500) {
      return message.tempReply("Please provide a valid time in hours (e.g. `kb*remind 1.5 Check oven`).");
    }

    const reminderText = args.slice(2).join(" ").trim();
    if (!reminderText) {
      return message.tempReply("Please provide a reminder message!");
    }

    const entry = {
      authorId: message.author.id,
      reminder: reminderText,
      time: Date.now() + timeHours * 60 * 60 * 1000,
    };

    reminders[userKey] = entry;
    saveReminders();
    scheduleReminder(bot, userKey, entry);

    const remindEmbed = new EmbedBuilder()
      .setTitle("Reminder Set! ⏰")
      .setColor("#3498DB")
      .addFields(
        { name: "Reminder", value: reminderText, inline: true },
        { name: "Alerts In", value: `${timeHours} hour(s)`, inline: true }
      );

    return message.tempReply({ embeds: [remindEmbed] }, 15000);
  },
};
