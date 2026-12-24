// away.js
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "away.json");
let db = {};
try { db = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { db = {}; }

const save = () => fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
const clean = (jid = "") => jid.split(":")[0].split("@")[0].replace(/\D/g, "");
const cooldown = new Map();

function setAway(jid, reason = "I'm away right now") {
  const id = clean(jid);
  db[id] = { reason, since: Date.now() };
  save();
  return db[id];
}

function removeAway(jid) {
  const id = clean(jid);
  const was = db[id];
  delete db[id];
  save();
  return was;
}

function getAway(jid) {
  return db[clean(jid)] || null;
}

function timeAgo(ms) {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

// Call this on every incoming message
async function checkAway(sock, m) {
  try {
    if (!m?.message || m.key.fromMe) return;
    const chat = m.key.remoteJid;
    const sender = m.key.participant || chat;
    const text =
      m.message.conversation ||
      m.message.extendedTextMessage?.text ||
      m.message.imageMessage?.caption || "";

    const mentioned =
      m.message.extendedTextMessage?.contextInfo?.mentionedJid || [];

    // Who is away? DM owner, or mentioned person in group
    const targets = chat.endsWith("@g.us") ? mentioned : [chat];

    for (const target of targets) {
      const away = getAway(target);
      if (!away) continue;
      if (clean(target) === clean(sender)) continue;

      const key = `${clean(target)}:${clean(sender)}`;
      if (Date.now() - (cooldown.get(key) || 0) < 5 * 60 * 1000) continue;
      cooldown.set(key, Date.now());

      await sock.sendMessage(chat, {
        text:
          `💤 *Away*\n\n` +
          `@${clean(target)} is away.\n` +
          `📌 *Reason:* ${away.reason}\n` +
          `⏰ *Since:* ${timeAgo(away.since)}`,
        mentions: [target],
      }, { quoted: m });
    }
  } catch (e) {
    console.error("away check error:", e.message);
  }
}

// Command handler: .away <reason> | .away off | .away check @user
async function awayCommand(sock, m, args = []) {
  const chat = m.key.remoteJid;
  const sender = m.key.participant || chat;
  const reply = (text) => sock.sendMessage(chat, { text }, { quoted: m });
  const sub = (args[0] || "").toLowerCase();

  if (!sub) {
    const a = getAway(sender);
    return reply(a
      ? `💤 You are away\n📌 ${a.reason}\n⏰ ${timeAgo(a.since)}\n\nType *.away off* to return`
      : `Usage:\n*.away <reason>*\n*.away off*\n*.away check @user*`);
  }

  if (["off", "back", "remove", "stop"].includes(sub)) {
    const was = removeAway(sender);
    return reply(was ? `✅ Welcome back! Away removed.\nYou were away ${timeAgo(was.since)}` : `You were not away.`);
  }

  if (sub === "check") {
    const mentioned = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
    if (!mentioned) return reply(`Tag user: *.away check @user*`);
    const a = getAway(mentioned);
    return reply(a ? `💤 @${clean(mentioned)} is away\n📌 ${a.reason}\n⏰ ${timeAgo(a.since)}` : `✅ @${clean(mentioned)} is not away.`);
  }

  const reason = args.join(" ");
  setAway(sender, reason);
  return reply(`💤 *Away mode ON*\n📌 Reason: ${reason}\n\nI will auto-reply people who DM/mention you.\nType *.away off* when back.`);
}

module.exports = { setAway, removeAway, getAway, checkAway, awayCommand };