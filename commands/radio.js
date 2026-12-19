// commands/radio.js
const {
  startShuffleRadio,
  stopShuffleRadio,
  requestSongInRadio,
  radioState,
  buildNowPlayingPayload,
} = require("../stream_local_songs");

module.exports = {
  name: "radio",
  description: "Controls the local radio stream (start, request, skip, stop, np)",
  async execute(message, args) {
    if (!message.member || !message.member.voice) {
      return message.tempReply("This command can only be used inside a server channel!");
    }

    const vc = message.member.voice.channel;
    if (!vc) {
      return message.tempReply("Join a voice channel first.");
    }

    const currentRadio = radioState.get(message.guild.id);
    const action = Array.isArray(args) ? args[1]?.toLowerCase() : undefined;

    switch (action) {
      case "start":
        if (currentRadio && !currentRadio.stopped) {
          return message.tempReply("📻 The local radio is already playing!");
        }
        message.delete().catch(() => {});
        await startShuffleRadio(vc, message.channel);
        return;

      case "request":
      case "req": {
        if (!currentRadio || currentRadio.stopped) {
          return message.tempReply("Start the radio first with `kb*radio start`!");
        }
        const query = args.slice(2).join(" ").trim();
        if (!query) {
          return message.tempReply("Usage: `kb*radio request <song name>`");
        }
        const res = await requestSongInRadio(message.guild.id, query);
        if (!res.ok) {
          return message.tempReply(`❌ ${res.reason}`);
        }
        return message.tempReply(`⏭️ Queued next: **${res.title}**`);
      }

      case "skip":
        if (!currentRadio || currentRadio.stopped) {
          return message.tempReply("The local radio isn't running right now.");
        }
        currentRadio.player.stop();
        return message.tempReply("⏭️ Skipped current track!");

      case "np": {
        if (!currentRadio || currentRadio.stopped || !currentRadio.currentTrack) {
          return message.tempReply("The local radio isn't running right now.");
        }
        const payload = await buildNowPlayingPayload(currentRadio.currentTrack, currentRadio.volume ?? 0.5, state.trackStartedAt);
        return message.tempReply(payload, 25000);
      }

      case "stop":
        if (!currentRadio || currentRadio.stopped) {
          return message.tempReply("The radio is already stopped.");
        }
        await stopShuffleRadio(message.guild.id);
        return message.tempReply("⏹️ Local radio stopped.");

      default:
        return message.tempReply("Usage: `kb*radio start`, `kb*radio request <song>`, `kb*radio skip`, `kb*radio np`, or `kb*radio stop`");
    }
  },
};
