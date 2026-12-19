// commands/vol.js
const { radioState, buildNowPlayingPayload } = require("../stream_local_songs");

module.exports = {
  name: "vol",
  description: "Checks or adjusts the local radio volume (0-100).",
  async execute(message, args) {
    const tempReply = async (text) => {
      const reply = await message.reply(text);
      setTimeout(() => {
        reply.delete().catch(() => {});
        message.delete().catch(() => {});
      }, 5000);
    };

    const currentRadio = radioState.get(message.guild.id);
    if (!currentRadio || currentRadio.stopped) {
      return tempReply("The local radio isn't running right now.");
    }

    if (!args[1]) {
      return tempReply(`🔊 Current radio volume: **${Math.round((currentRadio.volume ?? 0.5) * 100)}%**`);
    }

    const newVol = parseInt(args[1], 10);
    if (isNaN(newVol) || newVol < 0 || newVol > 100) {
      return tempReply("Please provide a volume level between **0** and **100**.");
    }

    currentRadio.volume = newVol / 100;

    if (currentRadio.currentResource && currentRadio.currentResource.volume) {
      currentRadio.currentResource.volume.setVolume(Math.pow(currentRadio.volume, 2));
    }

    if (currentRadio.nowPlayingMsg && currentRadio.currentTrack) {
      const payload = await buildNowPlayingPayload(currentRadio.currentTrack, currentRadio.volume, currentRadio.trackStartedAt);
      await currentRadio.nowPlayingMsg.edit(payload).catch(() => {});
    }

    return tempReply(`🔊 Radio volume set to **${newVol}%**`);
  },
};
