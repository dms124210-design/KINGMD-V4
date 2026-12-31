'use strict';
const crypto = require('crypto');
const os = require('os');
const QRCode = require('qrcode');
const { say, argText, quotedText } = require('./util.js');

// Small calculator so user text is never evaluated as code.
function calculate(expression) {
    const tokens = expression.replace(/\s+/g, '').match(/\d+(\.\d+)?|[-+*/%^()]/g);
    if (!tokens || tokens.join('') !== expression.replace(/\s+/g, '')) throw new Error('Use numbers and + - * / % ^ ( )');
    let i = 0;
    const atom = () => {
        const t = tokens[i++];
        if (t === '-') return -atom();
        if (t === '(') { const v = sum(); i++; return v; }
        const v = Number(t);
        if (Number.isNaN(v)) throw new Error('Invalid expression');
        return v;
    };
    const power = () => { const v = atom(); return tokens[i] === '^' ? (i++, v ** power()) : v; };
    const product = () => {
        let v = power();
        while (['*', '/', '%'].includes(tokens[i])) { const op = tokens[i++]; const n = power(); v = op === '*' ? v * n : op === '/' ? v / n : v % n; }
        return v;
    };
    const sum = () => {
        let v = product();
        while (['+', '-'].includes(tokens[i])) { const op = tokens[i++]; const n = product(); v = op === '+' ? v + n : v - n; }
        return v;
    };
    const result = sum();
    if (i < tokens.length) throw new Error('Invalid expression');
    return result;
}
const flipped = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz.?!'].map((c, i) => [c, [...'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz˙¿¡'][i]]));
const small = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'][i]]));
const flip = (s) => [...s.toLowerCase()].reverse().map((c) => flipped[c] || c).join('');

function age(s) {
    const born = new Date(s);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(born.getTime()) || born > new Date()) throw new Error('Use .age YYYY-MM-DD');
    const now = new Date();
    let years = now.getFullYear() - born.getFullYear();
    if (now < new Date(now.getFullYear(), born.getMonth(), born.getDate())) years--;
    return `${years} years (${Math.floor((now - born) / 86400000).toLocaleString('en-US')} days)`;
}

const TOOLS = {
    calc: (s) => `${s} = ${calculate(s)}`,
    hash: (s) => ['md5', 'sha1', 'sha256'].map((a) => `${a}: ${crypto.createHash(a).update(s).digest('hex')}`).join('\n'),
    base64: (s) => /^decode\s+/i.test(s) ? Buffer.from(s.slice(7), 'base64').toString() : Buffer.from(s).toString('base64'),
    binary: (s) => [...Buffer.from(s)].map((b) => b.toString(2).padStart(8, '0')).join(' '),
    binarytotext: (s) => Buffer.from((s.match(/[01]{8}/g) || []).map((b) => parseInt(b, 2))).toString(),
    encrypt: (s) => Buffer.from(s).toString('base64'),
    decrypt: (s) => Buffer.from(s, 'base64').toString(),
    timestamp: (s) => { const d = s ? new Date(/^\d+$/.test(s) ? Number(s) * 1000 : s) : new Date(); return `${d.toISOString()}\nUnix: ${Math.floor(d / 1000)}`; },
    count: (s) => `Characters: ${[...s].length}\nWords: ${(s.match(/\S+/g) || []).length}\nLines: ${s.split('\n').length}`,
    reverse: (s) => [...s].reverse().join(''),
    case: (s) => `UPPER: ${s.toUpperCase()}\nlower: ${s.toLowerCase()}\nTitle: ${s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}`,
    palindrome: (s) => { const c = s.toLowerCase().replace(/[^a-z0-9]/g, ''); return c === [...c].reverse().join('') ? '✅ Palindrome' : '❌ Not a palindrome'; },
    age,
    fliptext: flip,
    smallcaps: (s) => [...s.toLowerCase()].map((c) => small[c] || c).join(''),
    readmore: (s) => { const [a, b = ''] = s.split('|'); return a + '\u200e'.repeat(4001) + b; },
    cpu: () => `${os.cpus()[0]?.model || 'CPU'}\nCores: ${os.cpus().length}\nLoad: ${os.loadavg()[0].toFixed(2)}\nRAM used by bot: ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`
};
TOOLS.calculator = TOOLS.calc;
TOOLS.flip = TOOLS.fliptext;
const NO_INPUT = ['cpu', 'timestamp'];

async function handleToolCommand(sock, chatId, message, command) {
    const input = argText(message) || quotedText(message);
    try {
        if (['qr', 'qrcode', 'qmaker'].includes(command)) {
            if (!input) throw new Error(`Usage: .${command} <text>`);
            return await sock.sendMessage(chatId, { image: await QRCode.toBuffer(input, { width: 512 }), caption: 'QR code' }, { quoted: message });
        }
        const tool = TOOLS[command];
        if (!tool) return await say(sock, chatId, message, `⏳ .${command} is not available yet.`);
        if (!input && !NO_INPUT.includes(command)) throw new Error(`Usage: .${command} <text>`);
        await say(sock, chatId, message, String(tool(input)));
    } catch (error) {
        await say(sock, chatId, message, `❌ ${error.message}`);
    }
}
module.exports = { handleToolCommand, names: [...Object.keys(TOOLS), 'qr', 'qrcode', 'qmaker'] };
