const fs = require('fs');
const path = require('path');
let settings = {};
try { settings = require('../../settings.js'); } catch {}

async function githubCommand(sock, chatId, message) {
  const reply = t => sock.sendMessage(chatId, { text: t }, { quoted: message });
  try { await sock.sendMessage(chatId, { react: { text: '🐙', key: message.key } }); } catch {}

  try {
    const raw = String(
      settings.githubRepo ||
      settings.repoUrl ||
      settings.updateZipUrl ||
      ''
    );

    // Accept: https://github.com/user/repo
    //         https://github.com/user/repo/archive/refs/heads/main.zip
    //         user/repo
    let repo = null;
    let m = raw.match(/github\.com[/:]([^/\s]+)\/([^/\s#?]+)/i);
    if (m) repo = `${m[1]}/${m[2]}`;
    else if (/^[^/\s]+\/[^/\s]+$/.test(raw.trim())) repo = raw.trim();

    if (!repo) throw new Error('Repository URL is not configured in settings.js');
    repo = repo.replace(/\.git$/i, '');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: {
        'User-Agent': 'SONIC-PRO-V4',
        'Accept': 'application/vnd.github+json'
      },
      signal: controller.signal
    }).finally(() => clearTimeout(timer));

    if (!res.ok) throw new Error(`GitHub API returned ${res.status}`);
    const json = await res.json();

    const updated = new Date(json.updated_at).toLocaleString('en-GB', {
      timeZone: 'Africa/Nairobi',
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false
    });

    const txt =
`*乂 SONIC PRO V4 REPOSITORY 乂*

✩ *Name:* ${json.full_name}
✩ *Watchers:* ${json.watchers_count}
✩ *Size:* ${(json.size / 1024).toFixed(2)} MB
✩ *Last Updated:* ${updated}
✩ *URL:* ${json.html_url}
✩ *Forks:* ${json.forks_count}
✩ *Stars:* ${json.stargazers_count}`;

    const imgPath = path.join(__dirname, '../assets/bot_image.jpg');
    if (fs.existsSync(imgPath)) {
      await sock.sendMessage(chatId, { image: fs.readFileSync(imgPath), caption: txt }, { quoted: message });
    } else {
      await reply(txt);
    }

    try { await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }); } catch {}
  } catch (error) {
    console.error('[github]', error.message);
    try { await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }); } catch {}
    await reply('❌ Could not fetch repository information.\nCheck `githubRepo` in settings.js\n\nExample:\n`githubRepo: "username/repo-name",`');
  }
}

module.exports = githubCommand;