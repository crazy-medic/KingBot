// commands/version.js
const { version } = require("../package.json");

module.exports = {
  name: "version",
  description: "Displays the current bot version.",
  execute(message, args) {
    return message.reply(`🤖 **KingBot** is currently running **v${version}**`);
  },
};
