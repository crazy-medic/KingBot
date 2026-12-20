// stream_local_songs.js
const {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  StreamType,
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState,
} = require("@discordjs/voice");
const {
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const fs = require("fs");
const path = require("path");
const ffmpegStatic = require("ffmpeg-static");
const mm = require("music-metadata");

if (ffmpegStatic) {
  process.env.FFMPEG_PATH = ffmpegStatic;
}

const MUSIC_PATH = "/mnt/Storage/Music";
const RADIO_MSG_FILE = path.join(__dirname, "Storage/radio_msg.json");
const META_CACHE_FILE = path.join(__dirname, "Storage/metadata_cache.json");
let persistentMetaCache = null;

function loadMetaCache() {
  if (persistentMetaCache) return persistentMetaCache;
  try {
    if (!fs.existsSync(META_CACHE_FILE)) {
      fs.writeFileSync(META_CACHE_FILE, "{}", "utf8");
    }
    persistentMetaCache = JSON.parse(fs.readFileSync(META_CACHE_FILE, "utf8") || "{}");
  } catch (err) {
    console.error("[RADIO] Failed to load metadata cache:", err.message);
    persistentMetaCache = {};
  }
  return persistentMetaCache;
}

function saveMetaCache() {
  if (!persistentMetaCache) return;
  try {
    fs.writeFileSync(META_CACHE_FILE, JSON.stringify(persistentMetaCache, null, 2));
  } catch (err) {
    console.error("[RADIO] Failed to save metadata cache:", err.message);
  }
}

//============ END DECLARATIONS ABOVE HERE =======================//

function saveRadioMessageRef(guildId, channelId, messageId) {
  try {
    let data = {};
    if (fs.existsSync(RADIO_MSG_FILE)) {
      data = JSON.parse(fs.readFileSync(RADIO_MSG_FILE, "utf8") || "{}");
    }
    data[guildId] = { ...(data[guildId] || {}), channelId, messageId };
    fs.writeFileSync(RADIO_MSG_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("[RADIO] Failed to save radio message ref:", err.message);
  }
}

function saveHelpMessageRef(guildId, channelId, messageId) {
  try {
    let data = {};
    if (fs.existsSync(RADIO_MSG_FILE)) {
      data = JSON.parse(fs.readFileSync(RADIO_MSG_FILE, "utf8") || "{}");
    }
    if (!data[guildId]) data[guildId] = {};
    data[guildId].helpChannelId = channelId;
    data[guildId].helpMessageId = messageId;
    fs.writeFileSync(RADIO_MSG_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("[RADIO] Failed to save help message ref:", err.message);
  }
}

async function resetRadioButtonsOnBoot(client) {
  try {
    if (!fs.existsSync(RADIO_MSG_FILE)) return;
    const data = JSON.parse(fs.readFileSync(RADIO_MSG_FILE, "utf8") || "{}");
    for (const [guildId, ref] of Object.entries(data)) {
      if (!ref?.channelId || !ref?.messageId) continue;
      const channel = await client.channels.fetch(ref.channelId).catch(() => null);
      if (!channel) continue;
      const msg = await channel.messages.fetch(ref.messageId).catch(() => null);
      if (!msg) continue;
      await msg.edit({ components: buildRadioButtons(false) }).catch(() => {});
      console.log(`[RADIO] Re-enabled Start button on saved card for guild ${guildId}`);
    }
  } catch (err) {
    console.error("[RADIO] Failed to reset radio buttons on boot:", err.message);
  }
}

// Shared tracking map: guildId -> { queue, connection, player, stopped, libraryCache, textChannel, nowPlayingMsg, currentTrack, currentResource, volume, emptyTimer }
const radioState = new Map();

function formatDuration(seconds) {
  if (!seconds || isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function cleanSearchQuery(rawName) {
  return rawName
    .replace(/^\d+\s*[-._]\s*/, "")
    .replace(/\[.*?\]|\(.*?\)/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchItunesMetadata(query) {
  try {
    const apiHost = ["itunes", "apple", "com"].join(".");
    const url = new URL(`https://${apiHost}/search`);
    url.searchParams.set("term", query);
    url.searchParams.set("media", "music");
    url.searchParams.set("entity", "song");
    url.searchParams.set("limit", "1");

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(2000) });

    if (!res.ok) return null;

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("json") && !contentType.includes("javascript")) return null;

    const data = await res.json();
    const track = data.results?.[0];
    if (!track) return null;

    return {
      title: track.trackName || null,
      artist: track.artistName || null,
      album: track.collectionName || null,
      artworkUrl: track.artworkUrl100 ? track.artworkUrl100.replace("100x100bb", "600x600bb") : null,
    };
  } catch (err) {
    console.error("[RADIO] iTunes metadata lookup failed:", err.message);
    return null;
  }
}

function getAudioFilesRecursively(dir) {
  let results = [];
  try {
    if (!fs.existsSync(dir)) {
      console.error(`[RADIO] Storage path does not exist: ${dir}`);
      return results;
    }
    const list = fs.readdirSync(dir);
    list.forEach((file) => {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (stat && stat.isDirectory()) {
        results = results.concat(getAudioFilesRecursively(fullPath));
      } else {
        const ext = path.extname(file).toLowerCase();
        if ([".mp3", ".m4a", ".flac", ".wav", ".ogg"].includes(ext)) {
          results.push({
            id: fullPath,
            name: path.basename(file, ext),
            folder: path.basename(path.dirname(fullPath)),
          });
        }
      }
    });
  } catch (err) {
    console.error(`[RADIO] Error scanning directory ${dir}:`, err);
  }
  return results;
}

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function levenshtein(s1, s2) {
  const track = Array(s2.length + 1).fill(null).map(() => Array(s1.length + 1).fill(null));
  for (let i = 0; i <= s1.length; i += 1) track[0][i] = i;
  for (let j = 0; j <= s2.length; j += 1) track[j][0] = j;
  for (let j = 1; j <= s2.length; j += 1) {
    for (let i = 1; i <= s1.length; i += 1) {
      const indicator = s1[i - 1] === s2[j - 1] ? 0 : 1;
      track[j][i] = Math.min(track[j][i - 1] + 1, track[j - 1][i] + 1, track[j - 1][i - 1] + indicator);
    }
  }
  return track[s2.length][s1.length];
}

async function requestSongInRadio(guildId, searchName) {
  const state = radioState.get(guildId);
  if (!state || state.stopped) return { ok: false, reason: "Radio isn't running right now." };

  if (!state.libraryCache || state.libraryCache.length === 0) {
    state.libraryCache = getAudioFilesRecursively(MUSIC_PATH);
  }

  const searchWords = searchName.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);
  if (searchWords.length === 0) return { ok: false, reason: "Please provide a song name." };

  let matchedItem = null;

  for (const item of state.libraryCache) {
    let tagInfo = "";
    try {
      const meta = await mm.parseFile(item.id, { skipCovers: true, duration: true });
      tagInfo = `${meta.common.title || ""} ${meta.common.artist || ""}`;
    } catch (_) {}

    const blob = `${item.name} ${item.folder} ${tagInfo}`.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
    const terms = blob.split(/\s+/).filter(Boolean);

    const isMatch = searchWords.every((word) => {
      if (blob.includes(word)) return true;
      return terms.some((term) => {
        if (term.length < 3) return false;
        const allowedTypos = word.length > 5 ? 2 : 1;
        return levenshtein(word, term) <= allowedTypos;
      });
    });

    if (isMatch) {
      matchedItem = item;
      break;
    }
  }

  if (!matchedItem) {
    return { ok: false, reason: `Could not find **${searchName}** in your library.` };
  }

  state.queue.push(matchedItem);
  return { ok: true, title: cleanSearchQuery(matchedItem.name) || matchedItem.name };
}

function buildRadioButtons(isRunning = true) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("radio_start")
      .setLabel("Start")
      .setEmoji("▶️")
      .setStyle(ButtonStyle.Success)
      .setDisabled(isRunning),
    new ButtonBuilder()
      .setCustomId("radio_skip")
      .setLabel("Skip")
      .setEmoji("⏭️")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(!isRunning),
    new ButtonBuilder()
      .setCustomId("radio_reshuffle")
      .setLabel("Reshuffle")
      .setEmoji("🔀")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!isRunning),
    new ButtonBuilder()
      .setCustomId("radio_stop")
      .setLabel("Stop")
      .setEmoji("⏹️")
      .setStyle(ButtonStyle.Danger)
      .setDisabled(!isRunning)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("radio_vol_down")
      .setLabel("Vol -")
      .setEmoji("🔉")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!isRunning),
    new ButtonBuilder()
      .setCustomId("radio_vol_up")
      .setLabel("Vol +")
      .setEmoji("🔊")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!isRunning)
  );

  return [row1, row2];
}

async function resolveTrackMetadata(item) {
  if (item._meta) return item._meta;

  const diskCache = loadMetaCache();
  const cachedEntry = diskCache[item.id];

  let title = cachedEntry?.title || cleanSearchQuery(item.name) || item.name;
  let artist = cachedEntry?.artist || (item.folder !== "Music" ? item.folder : null);
  let album = cachedEntry?.album || null;
  let durationSec = cachedEntry?.durationSec || 0;
  let pictureBuffer = null;
  let pictureExt = "jpg";
  let externalArtworkUrl = cachedEntry?.externalArtworkUrl || null;

  // 1. Read embedded ID3/FLAC tags & cover picture from the audio file
  try {
    const metadata = await mm.parseFile(item.id);
    if (!cachedEntry?.title && metadata.common.title) title = metadata.common.title;
    if (!cachedEntry?.artist && metadata.common.artist) artist = metadata.common.artist;
    if (!cachedEntry?.album && metadata.common.album) album = metadata.common.album;
    if (metadata.format.duration) durationSec = metadata.format.duration;

    const picture = metadata.common.picture?.[0];
    if (picture) {
      pictureExt = picture.format === "image/png" ? "png" : "jpg";
      pictureBuffer = Buffer.from(picture.data);
    }
  } catch (err) {
    console.error(`[RADIO] Metadata read warning for ${item.name}:`, err.message);
  }

  // 2. Only hit iTunes if we haven't already cached this track AND info/cover is missing
  if (!cachedEntry && (!pictureBuffer || !artist || !album)) {
    const searchQuery = artist ? `${artist} ${title}` : cleanSearchQuery(item.name);
    const itunes = await fetchItunesMetadata(searchQuery);

    if (itunes) {
      if (!artist && itunes.artist) artist = itunes.artist;
      if (!album && itunes.album) album = itunes.album;
      if (!pictureBuffer && itunes.artworkUrl) {
        externalArtworkUrl = itunes.artworkUrl;
      }
    }

    // Save to disk (even if iTunes found nothing) so we never re-query the network for this file
    diskCache[item.id] = {
      title,
      artist,
      album,
      durationSec,
      externalArtworkUrl,
    };
    saveMetaCache();
  }

  item._meta = { title, artist, album, durationSec, pictureBuffer, pictureExt, externalArtworkUrl };
  return item._meta;
}

async function buildNowPlayingPayload(item, volume = 0.5, startedAt = null, includeFiles = true) {
  const meta = await resolveTrackMetadata(item);
  const totalStr = formatDuration(meta.durationSec);

  let runtimeValue = totalStr;
  if (startedAt && meta.durationSec > 0) {
    const elapsedSec = Math.min(meta.durationSec, Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    const filledBlocks = Math.min(15, Math.max(0, Math.round((elapsedSec / meta.durationSec) * 15)));
    const bar = "▰".repeat(filledBlocks) + "▱".repeat(15 - filledBlocks);
    runtimeValue = `${bar} / **${totalStr}**`;
  }

  const volPercent = Math.round(volume * 100);
  const files = [];

  if (includeFiles && meta.pictureBuffer) {
    files.push(new AttachmentBuilder(meta.pictureBuffer, { name: `cover.${meta.pictureExt}` }));
  }

  const embed = new EmbedBuilder()
    .setColor("#1DB954")
    .setAuthor({ name: "📻 Local Storage Radio — Now Playing" })
    .setTitle(meta.title)
    .addFields(
      { name: "Artist", value: meta.artist || "Unknown Artist", inline: true },
      { name: "Album", value: meta.album || "Local Library", inline: true },
      { name: "Runtime", value: runtimeValue, inline: false }
    )
    .setFooter({ text: `Volume: ${volPercent}% • kb*radio request <song> to queue next` })
    .setTimestamp();

  if (meta.pictureBuffer) {
    embed.setThumbnail(`attachment://cover.${meta.pictureExt}`);
  } else if (meta.externalArtworkUrl) {
    embed.setThumbnail(meta.externalArtworkUrl);
  }

  return {
    embeds: [embed],
    files,
    components: buildRadioButtons(true),
  };
}

async function playNext(guildId) {
  const state = radioState.get(guildId);
  if (!state || state.stopped) return;

  // Stop the previous song's progress timer immediately before doing any async work
  if (state.progressTimer) {
    clearInterval(state.progressTimer);
    state.progressTimer = null;
  }

  if (state.queue.length === 0) {
    if (!state.libraryCache || state.libraryCache.length === 0) {
      state.libraryCache = getAudioFilesRecursively(MUSIC_PATH);
    }
    if (state.libraryCache.length === 0) {
      console.log("[RADIO] No local audio files found in storage path.");
      return;
    }
    state.queue = shuffle(state.libraryCache);
  }

  const nextItem = state.queue.pop();
  state.currentTrack = nextItem;
  state.trackStartedAt = Date.now();
  console.log(`[RADIO] Now playing local file: ${nextItem.name}`);

  if (state.currentStream) {
    try { state.currentStream.destroy(); } catch (_) {}
  }

  const fileStream = fs.createReadStream(nextItem.id);
  state.currentStream = fileStream;

  const resource = createAudioResource(fileStream, {
    inputType: StreamType.Arbitrary,
    inlineVolume: true,
  });

  state.currentResource = resource;
  resource.volume.setVolume(Math.pow(state.volume ?? 0.5, 2));
  state.player.play(resource);

  if (state.textChannel) {
    try {
      const payload = await buildNowPlayingPayload(nextItem, state.volume ?? 0.5, state.trackStartedAt, true);
      const isLastMessage =
        state.nowPlayingMsg &&
        state.textChannel.lastMessageId === state.nowPlayingMsg.id;

      if (state.nowPlayingMsg && isLastMessage) {
        await state.nowPlayingMsg.edit(payload);
      } else {
        if (state.nowPlayingMsg) {
          await state.nowPlayingMsg.delete().catch(() => {});
        }
        state.nowPlayingMsg = await state.textChannel.send(payload);
      }
    } catch (err) {
      try {
        const payload = await buildNowPlayingPayload(nextItem, state.volume ?? 0.5, state.trackStartedAt, true);
        state.nowPlayingMsg = await state.textChannel.send(payload);
      } catch (e) {
        console.error("[RADIO] Failed to send Now Playing embed:", e.message);
      }
    }

    if (state.nowPlayingMsg) {
      saveRadioMessageRef(guildId, state.nowPlayingMsg.channel.id, state.nowPlayingMsg.id);
    }

    state.progressTimer = setInterval(async () => {
        const s = radioState.get(guildId);
        if (!s || s.stopped || !s.nowPlayingMsg || s.currentTrack?.id !== nextItem.id) {
          clearInterval(state.progressTimer);
          return;
        }
        const tickPayload = await buildNowPlayingPayload(nextItem, s.volume ?? 0.5, s.trackStartedAt, false);
        if (s.stopped || s.currentTrack?.id !== nextItem.id) return;
        await s.nowPlayingMsg.edit({ embeds: tickPayload.embeds, components: tickPayload.components }).catch(() => {});
      }, 2000);
  }
}

async function startShuffleRadio(voiceChannel, textChannel = null, existingMsg = null) {
  const guildId = voiceChannel.guild.id;

  if (radioState.has(guildId) && !radioState.get(guildId).stopped) {
    console.log("[RADIO] Already running in this guild.");
    return;
  }

  // Destroy any lingering voice connection from an earlier session
  const existingConn = getVoiceConnection(guildId);
  if (existingConn) {
    try { existingConn.destroy(); } catch (_) {}
  }

  const player = createAudioPlayer();
  const connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId: voiceChannel.guild.id,
    adapterCreator: voiceChannel.guild.voiceAdapterCreator,
    selfDeaf: false,
  });

  connection.on("stateChange", async (oldState, newState) => {
    console.log(`[RADIO VOICE] ${oldState.status} -> ${newState.status}`);
    if (newState.status === VoiceConnectionStatus.Disconnected) {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch (_) {
        await stopShuffleRadio(guildId);
      }
    }
  });

  player.on("stateChange", (oldState, newState) => {
    console.log(`[RADIO PLAYER] ${oldState.status} -> ${newState.status}`);
  });

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
  } catch (err) {
    console.error("[RADIO] Voice connection failed to reach Ready state:", err.message);
    connection.destroy();
    return;
  }

  connection.subscribe(player);

  const state = {
    queue: [],
    connection,
    player,
    stopped: false,
    libraryCache: [],
    textChannel,
    nowPlayingMsg: existingMsg,
    currentTrack: null,
    currentResource: null,
    currentStream: null,
    volume: 0.5,
    emptyTimer: null,
  };

  radioState.set(guildId, state);

  player.on(AudioPlayerStatus.Idle, () => {
    playNext(guildId);
  });

  player.on("error", (error) => {
    console.error(`[RADIO] Audio player error: ${error.message}`);
    playNext(guildId);
  });

  await playNext(guildId);
}

function reshuffleRadio(guildId) {
  const state = radioState.get(guildId);
  if (!state || state.stopped) return false;
  state.libraryCache = getAudioFilesRecursively(MUSIC_PATH);
  state.queue = shuffle(state.libraryCache);
  return true;
}

async function changeRadioVolume(guildId, delta) {
  const state = radioState.get(guildId);
  if (!state || state.stopped) return null;

  const currentPercent = Math.round((state.volume ?? 0.5) * 100);
  const newPercent = Math.max(0, Math.min(100, currentPercent + delta));
  state.volume = newPercent / 100;

  if (state.currentResource && state.currentResource.volume) {
    state.currentResource.volume.setVolume(Math.pow(state.volume, 2));
  }

  if (state.nowPlayingMsg && state.currentTrack) {
    const payload = await buildNowPlayingPayload(state.currentTrack, state.volume, state.trackStartedAt);
    await state.nowPlayingMsg.edit(payload).catch(() => {});
  }

  return newPercent;
}

async function stopShuffleRadio(guildId) {
  const state = radioState.get(guildId);
  if (state) {
    if (state.emptyTimer) clearTimeout(state.emptyTimer);
    if (state.progressTimer) clearInterval(state.progressTimer);
    state.stopped = true;
    if (state.currentStream) {
      try { state.currentStream.destroy(); } catch (_) {}
    }
    state.player.stop(true);
    state.connection.destroy();

    if (state.nowPlayingMsg) {
      if (state.currentTrack) {
        const stoppedPayload = await buildNowPlayingPayload(state.currentTrack, state.volume ?? 0.5, null, false);
        await state.nowPlayingMsg.edit({
          embeds: stoppedPayload.embeds,
          components: buildRadioButtons(false),
        }).catch(() => {});
      } else {
        await state.nowPlayingMsg.edit({ components: buildRadioButtons(false) }).catch(() => {});
      }
    }

    radioState.delete(guildId);
    console.log(`[RADIO] Radio stopped for guild ${guildId}`);
  }
}

module.exports = {
  startShuffleRadio,
  stopShuffleRadio,
  reshuffleRadio,
  changeRadioVolume,
  requestSongInRadio,
  getAudioFilesRecursively,
  resetRadioButtonsOnBoot,
  saveHelpMessageRef,
  MUSIC_PATH,
  radioState,
  buildNowPlayingPayload,
};
