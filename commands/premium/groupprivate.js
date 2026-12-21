/**
 * groupprivate.js
 * Usage: .groupprivate on  -> only admins can send messages
 *        .groupprivate off -> everybody can send messages
 */
module.exports = {
  name: "groupprivate",
  alias: ["privategroup", "gprivate", "mute", "unmute"],
  category: "group",
  desc: "Make group private (only admins can chat)",
  use: ".groupprivate on/off",
  group: true,
  admin: true,
  botAdmin: true,

  async execute(sock, m, args, { reply, isGroup, isAdmin, isBotAdmin }) {
    try {
      if (!isGroup) return reply("❌ This command is for groups only.");
      if (!isAdmin) return reply("❌ Only group admins can use this.");
      if (!isBotAdmin) return reply("❌ Make me admin first.");

      const chat = m.key.remoteJid;
      const option = (args[0] || "").toLowerCase();

      if (!option) {
        return reply(
          "🔒 *Group Private*\n\n" +
          "*.groupprivate on* - Only admins can send messages\n" +
          "*.groupprivate off* - Everybody can send messages"
        );
      }

      if (option === "on" || option === "close" || option === "mute") {
        await sock.groupSettingUpdate(chat, "announcement");
        return reply("🔒 *Group is now private.*\nOnly admins can send messages.");
      }

      if (option === "off" || option === "open" || option === "unmute") {
        await sock.groupSettingUpdate(chat, "not_announcement");
        return reply("🔓 *Group is now open.*\nEverybody can send messages.");
      }

      return reply("❌ Use: *.groupprivate on* or *.groupprivate off*");
    } catch (err) {
      console.error("[groupprivate]", err);
      return reply("❌ Failed: " + err.message);
    }
  },
};