/**
 * commands/premium/schedule.js
 * .schedule 10m Hello
 * .schedule list
 * .schedule cancel <id>
 */
const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "../../schedule.json");
const premiumFile = path.join(__dirname, "../../premium.json");
let timers = new Map();
let initialized = false;

function load() {
  try { return JSON.parse(fs.readFileSync(file, "utf-8")); } catch { return []; }
}
function save(data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }

function isPremium(jid = "") {
  try {
    const list = JSON.parse(fs.readFileSync(premiumFile, "utf-8"));
    const num = jid.split("@")[0].split(":")[0];
    return list.map(x => String(x).replace(/\D/g, "")).includes(num);
  } catch { return false; }
}

async function react(sock, chatId, message, emoji) {
  try {
    await sock.sendMessage(chatId, {
      react: { text: emoji, key: message.key }
    });
  } catch {}
}

function parseTime(str) {
  const m = /^(\d+)(s|m|h|d)$/i.exec(str || "");
  if (!m) return null;
  return parseInt(m[1]) * { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2].toLowerCase()];
}
function formatTime(ms) {
  if (ms < 60000) return Math.round(ms / 1000) + "s";
  if (ms < 3600000) return Math.round(ms / 60000) + "m";
  if (ms < 86400000) return Math.round(ms / 3600000) + "h";
  return Math.round(ms / 86400000) + "d";
}

async function sendJob(sock, job) {
  try { await sock.sendMessage(job.chat, { text: job.text }); } catch (e) { console.error("[schedule]", e.message); }
  save(load().filter(j => j.id !== job.id));
  timers.delete(job.id);
}
function startTimer(sock, job) {
  const delay = job.sendAt - Date.now();
  if (delay <= 0) return sendJob(sock, job);
  timers.set(job.id, setTimeout(() => sendJob(sock, job), delay));
}
function init(sock) {
  if (initialized) return;
  initialized = true;
  for (const job of load()) startTimer(sock, job);
  console.log("⏰ Schedule loaded:", load().length);
}

async function scheduleCommand(sock, chatId, message, args = []) {
  const sender = message.key.participant || message.key.remoteJid;
  const reply = (text) => sock.sendMessage(chatId, { text }, { quoted: message });

  try {
    init(sock);
    await react(sock, chatId, message, "⏰");

    if (!isPremium(sender) && !message.key.fromMe) {
      await react(sock, chatId, message, "👑");
      return reply("👑 *Premium Only!*\n\n.schedule is for Premium users only.");
    }

    // If args not passed from main.js, extract from message text
    if (!args.length) {
      const text = message.message?.conversation ||
        message.message?.extendedTextMessage?.text || "";
      args = text.trim().split(/\s+/).slice(1);
    }

    const sub = (args[0] || "").toLowerCase();

    if (!sub) {
      return reply("⏰ *Schedule Message*\n\n*.schedule 10m Hello*\n*.schedule 2h Hello*\n*.schedule 1d Hello*\n*.schedule list*\n*.schedule cancel <id>*");
    }

    if (sub === "list") {
      const jobs = load().filter(j => j.chat === chatId);
      if (!jobs.length) return reply("📭 No scheduled messages here.");
      let text = "⏰ *Scheduled Messages*\n\n";
      for (const j of jobs) text += `🆔 *${j.id}* - in ${formatTime(j.sendAt - Date.now())}\n💬 ${j.text}\n\n`;
      return reply(text.trim());
    }

    if (["cancel", "delete", "del"].includes(sub)) {
      const id = args[1];
      if (!id) return reply("❌ Use: *.schedule cancel <id>*");
      const jobs = load();
      if (!jobs.find(j => j.id === id && j.chat === chatId)) return reply("❌ ID not found.");
      if (timers.has(id)) clearTimeout(timers.get(id));
      timers.delete(id);
      save(jobs.filter(j => j.id !== id));
      await react(sock, chatId, message, "🗑️");
      return reply(`✅ Cancelled *${id}*`);
    }

    const delay = parseTime(args[0]);
    const text = args.slice(1).join(" ");
    if (!delay) return reply("❌ Wrong time. Use *10s, 10m, 2h, 1d*");
    if (!text) return reply("❌ Example: *.schedule 10m Hello group*");
    if (delay > 30 * 86400000) return reply("❌ Maximum 30 days.");

    const job = {
      id: Math.random().toString(36).slice(2, 8),
      chat: chatId,
      sender,
      text: `⏰ *Scheduled Message*\n\n${text}`,
      sendAt: Date.now() + delay
    };

    const jobs = load();
    jobs.push(job);
    save(jobs);
    startTimer(sock, job);

    await react(sock, chatId, message, "✅");
    return reply(`✅ *Scheduled!*\n\n🆔 ID: *${job.id}*\n⏰ In: *${formatTime(delay)}*\n💬 ${text}`);
  } catch (err) {
    console.error("[schedule]", err);
    await react(sock, chatId, message, "❌");
    return reply("❌ Failed: " + err.message);
  }
}

module.exports = scheduleCommand;
module.exports.init = init;