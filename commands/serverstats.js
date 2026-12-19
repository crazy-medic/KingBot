// commands/serverstats.js
const { EmbedBuilder } = require("discord.js");
const fs = require("fs");
const path = require("path");

const STATS_FILE = path.join(__dirname, "../Storage/serverstats.json");
const DAY_MS = 24 * 60 * 60 * 1000;

function loadStats() {
  try {
    if (!fs.existsSync(STATS_FILE)) {
      fs.writeFileSync(STATS_FILE, JSON.stringify({ monitors: {} }, null, 2));
    }
    const raw = fs.readFileSync(STATS_FILE, "utf8").trim();
    const parsed = raw ? JSON.parse(raw) : { monitors: {} };
    if (!parsed.monitors) parsed.monitors = {};
    return parsed;
  } catch (err) {
    console.error("[SERVERSTATS] Error reading JSON:", err.message);
    return { monitors: {} };
  }
}

function saveStats(data) {
  try {
    fs.writeFileSync(STATS_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("[SERVERSTATS] Error writing JSON:", err.message);
  }
}

// Parse a single Uptime Kuma message (live or backfilled) using its exact createdTimestamp
async function processKumaMessage(message, deleteAfter = true) {
  const channelName = message.channel?.name?.toLowerCase() || "";
  const isMonitoredChannel =
    channelName.includes("server-checks") || channelName.includes("app-logs");

  if (!isMonitoredChannel) return false;
  if (!message.webhookId && !message.author?.bot) return false;

  const embed = message.embeds?.[0];
  const rawTitle = embed?.title || message.content || "";
  const rawDesc = embed?.description || "";
  const fields = embed?.fields || [];
  const combined = `${rawTitle}\n${rawDesc}`.trim();

  if (!combined && fields.length === 0) return false;

  const lower = combined.toLowerCase();
  let status = null;
  if (lower.includes("went down") || lower.includes("is down") || combined.includes("🔴") || combined.includes("❌")) {
    status = "DOWN";
  } else if (lower.includes("back online") || lower.includes("is up") || combined.includes("✅") || combined.includes("🟢")) {
    status = "UP";
  }

  const serviceField = fields.find((f) => f.name?.toLowerCase().includes("service name"));
  const pingField = fields.find((f) => f.name?.toLowerCase().includes("ping"));
  const errorField = fields.find((f) => f.name?.toLowerCase().includes("error"));

  let monitorName = serviceField?.value?.trim();
  if (!monitorName) {
    const bracketMatch = rawTitle.match(/\[([^\]]+)\]/);
    if (bracketMatch) {
      monitorName = bracketMatch[1].trim();
    } else {
      monitorName = rawTitle
        .replace(/[✅🔴🟢❌⚠️]/g, "")
        .replace(/your service/gi, "")
        .replace(/(is back online|went down|is down|is up)!?/gi, "")
        .trim() || "Unknown Service";
    }
  }

  const latestPing = pingField?.value?.trim() || null;
  const latestError = errorField?.value?.trim() || null;

  if (status) {
    const data = loadStats();
    const eventTime = message.createdTimestamp || Date.now();
    const category = channelName.includes("app-logs") ? "app-logs" : "server-checks";

    if (!data.monitors[monitorName]) {
      data.monitors[monitorName] = {
        category,
        currentStatus: status,
        lastPing: latestPing,
        lastError: status === "DOWN" ? latestError : null,
        lastChanged: eventTime,
        events: [],
      };
    }

    const mon = data.monitors[monitorName];
    mon.category = category;
    mon.currentStatus = status;
    if (latestPing) mon.lastPing = latestPing;
    mon.lastError = status === "DOWN" ? latestError : null;
    mon.lastChanged = eventTime;
    mon.events.push({ status, timestamp: eventTime });

    // Sort chronologically (important during backfill) and prune older than 7 days
    mon.events.sort((a, b) => a.timestamp - b.timestamp);
    const sevenDaysAgo = Date.now() - 7 * DAY_MS;
    mon.events = mon.events.filter((e) => e.timestamp >= sevenDaysAgo);

    saveStats(data);
    console.log(`[SERVERSTATS] Logged ${monitorName} -> ${status} (${category})`);
  }

  if (deleteAfter) {
    await message.delete().catch((err) => {
      console.error("[SERVERSTATS] Could not delete Kuma alert:", err.message);
    });
  }

  return true;
}

// Live listener wrapper for index.js
async function handleKumaMessage(message) {
  return processKumaMessage(message, true);
}

// Startup backfill: replays any unread Uptime Kuma messages left while bot was offline
async function backfillKumaHistory(client) {
  try {
    for (const [, guild] of client.guilds.cache) {
      const targetChannels = guild.channels.cache.filter((ch) => {
        if (!ch.isTextBased()) return false;
        const name = ch.name?.toLowerCase() || "";
        return name.includes("server-checks") || name.includes("app-logs");
      });

      for (const [, channel] of targetChannels) {
        const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
        if (!fetched || fetched.size === 0) continue;

        // Sort oldest -> newest so state transitions replay in exact chronological order
        const chronological = [...fetched.values()].sort(
          (a, b) => a.createdTimestamp - b.createdTimestamp
        );

        let count = 0;
        for (const msg of chronological) {
          const handled = await processKumaMessage(msg, true);
          if (handled) count++;
        }

        if (count > 0) {
          console.log(`[SERVERSTATS] Backfilled & cleaned ${count} missed alert(s) from #${channel.name}`);
        }
      }
    }
  } catch (err) {
    console.error("[SERVERSTATS] Backfill error:", err.message);
  }
}

function calculate24hMetrics(mon, now) {
  const windowStart = now - DAY_MS;
  const events24h = mon.events.filter((e) => e.timestamp >= windowStart);

  const upCount = events24h.filter((e) => e.status === "UP").length;
  const downCount = events24h.filter((e) => e.status === "DOWN").length;

  const priorEvents = mon.events.filter((e) => e.timestamp < windowStart);
  let stateAtCursor = priorEvents.length > 0
    ? priorEvents[priorEvents.length - 1].status
    : (events24h.length > 0 ? (events24h[0].status === "UP" ? "DOWN" : "UP") : mon.currentStatus);

  let cursor = windowStart;
  let onlineMs = 0;

  for (const ev of events24h) {
    if (stateAtCursor === "UP") {
      onlineMs += ev.timestamp - cursor;
    }
    stateAtCursor = ev.status;
    cursor = ev.timestamp;
  }

  if (stateAtCursor === "UP") {
    onlineMs += now - cursor;
  }

  const onlineHours = Math.min(24, Math.max(0, onlineMs / (60 * 60 * 1000)));
  return { upCount, downCount, onlineHours };
}

module.exports = {
  name: "serverstats",
  description: "Displays 24h Uptime Kuma metrics for servers and apps.",
  handleKumaMessage,
  backfillKumaHistory,
  async execute(message, args) {
    const data = loadStats();
    const entries = Object.entries(data.monitors);

    if (entries.length === 0) {
      return message.tempReply(
        "📊 No Uptime Kuma alerts have been recorded yet. Once alerts arrive in `#server-checks` or `#app-logs`, I'll log them and keep those channels clean!"
      );
    }

    const now = Date.now();
    const serverLines = [];
    const appLines = [];

    for (const [name, mon] of entries) {
      const { upCount, downCount, onlineHours } = calculate24hMetrics(mon, now);
      const icon = mon.currentStatus === "UP" ? "🟢" : "🔴";
      const errText = mon.currentStatus === "DOWN" && mon.lastError ? ` • \`${mon.lastError}\`` : "";
      const line = `${icon} **${name}** — \`${onlineHours.toFixed(1)}/24h\` • ⬆️ ${upCount} | ⬇️ ${downCount}${pingText}${errText}`;
      if (mon.category === "app-logs") {
        appLines.push(line);
      } else {
        serverLines.push(line);
      }
    }

    const embed = new EmbedBuilder()
      .setTitle("📊 24-Hour Infrastructure & App Stats")
      .setColor("#2ECC71")
      .setFooter({ text: "Auto-tracked from #server-checks & #app-logs • Auto-closes in 25s" })
      .setTimestamp();

    if (serverLines.length > 0) {
      embed.addFields({ name: "🖥️ Servers (#server-checks)", value: serverLines.join("\n"), inline: false });
    }
    if (appLines.length > 0) {
      embed.addFields({ name: "📦 Apps (#app-logs)", value: appLines.join("\n"), inline: false });
    }

    return message.tempReply({ embeds: [embed] }, 25000);
  },
};
