// Package imports.
const fs = require('fs');
['./Storage/coins.json', './Storage/xp.json', './Storage/reminders.json'].forEach(file => {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').trim() === "") {
    fs.writeFileSync(file, "{}", 'utf8');
  }
});

const Discord = require("discord.js");
const { Client, GatewayIntentBits, EmbedBuilder, ActivityType } = require("discord.js");
const PREFIX = require("./prefixFile.json");
const token = require("./tokenFile.json");
const xp = require("./Storage/xp.json");
const coins = require("./Storage/coins.json");
const reminders = require("./Storage/reminders.json");
const ffmpegStatic = require("ffmpeg-static");
const { handleKumaMessage, backfillKumaHistory } = require("./commands/serverstats");

if (ffmpegStatic) {
  process.env.FFMPEG_PATH = ffmpegStatic;
}

const {
  radioState,
  startShuffleRadio,
  stopShuffleRadio,
  reshuffleRadio,
  changeRadioVolume,
  resetRadioButtonsOnBoot,
} = require("./stream_local_songs");

const { scheduleReminder } = require("./commands/remind");
const { buildLeaderboardPayload } = require("./commands/top");

// Generating objects.
const bot = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildMembers,
  ],
});
bot.commands = new Discord.Collection();

// Reading the command files.
const commandFiles = fs
  .readdirSync("./commands/")
  .filter((file) => file.endsWith(".js"));
for (const file of commandFiles) {
  const command = require(`./commands/${file}`);
  console.log(`${file} loaded!`);
  bot.commands.set(command.name, command);
}

// Block for starting the bot + recovering persistent reminders.
bot.on("clientReady", async () => {
  console.log("KingBot is ready");
  bot.user.setActivity("kb*help", { type: ActivityType.Listening });

  // Re-enable the Start button on the existing Radio card if the bot restarted mid-stream
  await resetRadioButtonsOnBoot(bot);

  // Backfill and clean any missed Uptime Kuma alerts from #server-checks & #app-logs
  await backfillKumaHistory(bot);

  // Recover any reminders saved prior to restart
  for (const [userKey, entry] of Object.entries(reminders)) {
    if (entry && entry.reminder && entry.time) {
      scheduleReminder(bot, userKey, entry);
    }
  }
});

// Auto-disconnect radio immediately when no human listeners remain in the voice channel
bot.on("voiceStateUpdate", async (oldState, newState) => {
  const guildId = oldState.guild.id;
  const currentRadio = radioState.get(guildId);
  if (!currentRadio || currentRadio.stopped) return;

  const botChannelId = currentRadio.connection.joinConfig.channelId;
  const vc = oldState.guild.channels.cache.get(botChannelId);
  if (!vc) return;

  const humanListeners = vc.members.filter((m) => !m.user.bot).size;

  if (humanListeners === 0) {
    console.log(`[RADIO] Voice channel empty — stopping immediately in ${oldState.guild.name}`);
    await stopShuffleRadio(guildId);
  }
});

// Bot command checks and function access.
bot.on("messageCreate", async (message) => {
  if (!message.guild) return;

  // Intercept & clean Uptime Kuma webhook messages in #server-checks and #app-logs
  if (await handleKumaMessage(message)) return;

  if (!message.content.startsWith(PREFIX.prefix)) return;
  let args = message.content.substring(PREFIX.prefix.length).split(" ");
  if (message.author.bot) return;

  // Global ephemeral-style auto-cleanup helper for all prefix commands
  message.tempReply = async (payload, customMs = null) => {
    const sent = await message.reply(payload);
    const isRichCard = typeof payload === "object" && payload.embeds;
    const delay = customMs ?? (isRichCard ? 25000 : 6000);
    setTimeout(() => {
      sent.delete().catch(() => {});
      message.delete().catch(() => {});
    }, delay);
    return sent;
  };

  // Wrap message.reply & message.channel.send so existing commands auto-clean too
  const cmdName = args[0].toLowerCase();
  if (!["radio", "clear", "rps", "toss", "droll", "help"].includes(cmdName)) {
    const scheduleCleanup = (sent, payload) => {
      if (typeof payload === "object" && payload.components?.length > 0) return;
      const isRichCard = typeof payload === "object" && payload.embeds;
      setTimeout(() => {
        sent.delete().catch(() => {});
        message.delete().catch(() => {});
      }, isRichCard ? 25000 : 6000);
    };

    const origReply = message.reply.bind(message);
    message.reply = async (payload) => {
      const sent = await origReply(payload);
      scheduleCleanup(sent, payload);
      return sent;
    };

    const origSend = message.channel.send.bind(message.channel);
    message.channel.send = async (payload) => {
      const sent = await origSend(payload);
      scheduleCleanup(sent, payload);
      return sent;
    };
  }

  // XP section.
  let xpAdd = Math.floor(Math.random() * 10) + 1;
  if (!xp[message.author.id + message.guild.id]) {
    xp[message.author.id + message.guild.id] = { xp: 0, level: 1 };
  }
  let curLvl = xp[message.author.id + message.guild.id].level;
  let nxtLvl = curLvl * 300;
  xp[message.author.id + message.guild.id].xp += xpAdd;
  if (nxtLvl <= xp[message.author.id + message.guild.id].xp) {
    xp[message.author.id + message.guild.id].level += 1;
    let lvlUp = new EmbedBuilder()
      .setTitle("Level UP! 1️⃣⬆")
      .setColor("#edcf0e")
      .addFields({
        name: "Your New Level is:",
        value: xp[message.author.id + message.guild.id].level.toString(),
      });
    message.channel.send({ embeds: [lvlUp] }).then(m => setTimeout(() => m.delete().catch(() => {}), 8000));
  }
  fs.writeFile("./Storage/xp.json", JSON.stringify(xp, null, 2), (err) => {
    if (err) console.error("Error writing XP file:", err);
  });

  // Coin section.
  var coinAmt = Math.floor(Math.random() * 3);
  if (!coins[message.author.id + message.guild.id]) {
    coins[message.author.id + message.guild.id] = {
      money: 0,
      daily: "Not Collected",
    };
  }
  coins[message.author.id + message.guild.id].money += coinAmt;
  fs.writeFile(
    "./Storage/coins.json",
    JSON.stringify(coins, null, 2),
    (err) => {
      if (err) console.error("Error writing Coins file:", err);
    },
  );

  // Start of all bot commands
  switch (cmdName) {
    case "8ball":
      bot.commands.get("8ball").execute(message, args);
      break;
    case "affinity":
      bot.commands.get("affinity").execute(bot, message, args);
      break;
    case "balance":
    case "bal":
      bot.commands.get("balance").execute(bot, message, args);
      break;
    case "ban":
      bot.commands.get("ban").execute(bot, message, args);
      break;
    case "bot":
      bot.commands.get("botinfo").execute(bot, message, args);
      break;
    case "calc":
      bot.commands.get("calc").execute(bot, message, args);
      break;
    case "clear":
      bot.commands.get("clear").execute(bot, message, args);
      break;
    case "coin":
    case "pay":
      bot.commands.get("coin").execute(bot, message, args);
      break;
    case "daily":
      bot.commands.get("daily").execute(bot, message, args);
      break;
    case "devfbpage":
      bot.commands.get("devfbpage").execute(message, args);
      break;
    case "droll":
      bot.commands.get("droll").execute(bot, message, args);
      break;
    case "hate":
      bot.commands.get("hate").execute(message, args);
      break;
    case "hello":
    case "hi":
      bot.commands.get("hello").execute(message, args);
      break;
    case "help":
      bot.commands.get("help").execute(message, args);
      break;
    case "image":
      bot.commands.get("image").execute(message, args);
      break;
    case "insta":
      bot.commands.get("insta").execute(bot, message, args);
      break;
    case "level":
      bot.commands.get("level").execute(bot, message, args);
      break;
    case "love":
      bot.commands.get("love").execute(message, args);
      break;
    case "meme":
      bot.commands.get("meme").execute(message, args);
      break;
    case "ping":
      bot.commands.get("ping").execute(bot, message, args);
      break;
    case "radio":
      bot.commands.get("radio").execute(message, args);
      break;
    case "vol":
    case "volume":
      bot.commands.get("vol").execute(message, args);
      break;
    case "report":
      bot.commands.get("report").execute(message, args);
      break;
    case "remind":
      bot.commands.get("remind").execute(bot, message, args);
      break;
    case "rps":
      bot.commands.get("rps").execute(bot, message, args);
      break;
    case "server":
      bot.commands.get("server").execute(message, args);
      break;
    case "serverstats":
    case "stats":
      bot.commands.get("serverstats").execute(message, args);
      break;
    case "sysinfo":
      bot.commands.get("sysinfo").execute(bot, message, args);
      break;
    case "top":
    case "leaderboard":
      bot.commands.get("top").execute(message, args);
      break;
    case "toss":
      bot.commands.get("toss").execute(bot, message, args);
      break;
    case "user":
      bot.commands.get("user").execute(message, args);
      break;
    case "version":
      bot.commands.get("version").execute(message, args);
      break;
    case "weather":
      bot.commands.get("weather").execute(message, args);
      break;
  }
});

const startingRadio = new Set();

// Interactive button handler (Radio controls + Leaderboard tabs)
bot.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton()) return;

  // Leaderboard tab toggles
  if (interaction.customId === "lb_coins" || interaction.customId === "lb_xp") {
    const mode = interaction.customId === "lb_xp" ? "xp" : "coins";
    const payload = buildLeaderboardPayload(interaction.guild, mode);
    return interaction.update(payload).catch(() => {});
  }

  // Radio controls
  const radioIds = ["radio_start", "radio_skip", "radio_reshuffle", "radio_stop", "radio_vol_down", "radio_vol_up"];
  if (!radioIds.includes(interaction.customId)) return;

  const tempReply = async (text) => {
    await interaction.reply({ content: text, flags: 64 });
    setTimeout(() => interaction.deleteReply().catch(() => {}), 5000);
  };

  const memberVc = interaction.member?.voice?.channel;
  const currentRadio = radioState.get(interaction.guild.id);

  if (interaction.customId === "radio_start") {
    if ((currentRadio && !currentRadio.stopped) || startingRadio.has(interaction.guild.id)) {
      return tempReply("📻 The local radio is already starting or playing!");
    }
    if (!memberVc) {
      return tempReply("Join a voice channel first!");
    }
    startingRadio.add(interaction.guild.id);
    try {
      await tempReply("📻 Starting local radio...");
      await startShuffleRadio(memberVc, interaction.channel, interaction.message);
    } finally {
      startingRadio.delete(interaction.guild.id);
    }
    return;
  }
  if (!currentRadio || currentRadio.stopped) {
    return tempReply("The local radio is no longer running. Click Start to begin!");
  }
  if (!memberVc || memberVc.id !== currentRadio.connection.joinConfig.channelId) {
    return tempReply("Join the radio's voice channel to use these controls!");
  }
  if (interaction.customId === "radio_skip") {
    currentRadio.player.stop();
    return interaction.deferUpdate();
  }
  if (interaction.customId === "radio_reshuffle") {
    reshuffleRadio(interaction.guild.id);
    return tempReply("🔀 Reshuffled the entire library queue!");
  }
  if (interaction.customId === "radio_vol_down") {
    const newVol = await changeRadioVolume(interaction.guild.id, -20);
    return tempReply(`🔉 Volume lowered to **${newVol}%**`);
  }
  if (interaction.customId === "radio_vol_up") {
    const newVol = await changeRadioVolume(interaction.guild.id, 20);
    return tempReply(`🔊 Volume raised to **${newVol}%**`);
  }
  if (interaction.customId === "radio_stop") {
    await stopShuffleRadio(interaction.guild.id);
    return tempReply("⏹️ Local radio stopped.");
  }
});

// Bot login block.
bot.login(token.token);

// Healthcheck server for Homepage
const http = require('http');
http.createServer((req, res) => {
  if (bot.isReady()) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('OK');
  } else {
    res.writeHead(503, { 'Content-Type': 'text/plain' });
    res.end('Bot not ready');
  }
}).listen(9191, '0.0.0.0');
