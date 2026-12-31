'use strict';
const { say, argText, pick } = require('./util.js');

const WORDS = ['planet', 'guitar', 'castle', 'monkey', 'rocket', 'island', 'pencil', 'jungle', 'silver', 'window', 'garden', 'bridge'];
const FIVE = ['apple', 'brave', 'chair', 'dream', 'eagle', 'flame', 'grape', 'house', 'lemon', 'music', 'ocean', 'piano', 'river', 'stone', 'tiger'];
const RIDDLES = [['What has keys but opens no locks?', 'piano'], ['What gets wetter the more it dries?', 'towel'], ['What has hands but cannot clap?', 'clock'], ['What has a neck but no head?', 'bottle'], ['What goes up but never comes down?', 'age']];
const FLAGS = [['🇰🇪', 'kenya'], ['🇹🇿', 'tanzania'], ['🇺🇬', 'uganda'], ['🇳🇬', 'nigeria'], ['🇿🇲', 'zambia'], ['🇯🇵', 'japan'], ['🇧🇷', 'brazil'], ['🇨🇦', 'canada'], ['🇫🇷', 'france'], ['🇮🇳', 'india']];
const WYR = ['Would you rather fly or be invisible?', 'Would you rather live by the sea or in the mountains?', 'Would you rather have more time or more money?', 'Would you rather never use your phone or never watch films again?'];
const games = new Map();
const clearGame = (chatId) => games.delete(chatId);
const startGame = (chatId, answer, type) => games.set(chatId, { answer, type, tries: 6 });

async function handleGameCommand(sock, chatId, message, command) {
    const arg = argText(message).toLowerCase();
    const reply = (text) => say(sock, chatId, message, text);
    const start = (answer, question) => { games.set(chatId, { answer, type: command, tries: 6 }); return reply(`${question}\n\nAnswer with .guess <answer>  (.hint, .giveup)`); };
    if (command === 'scramble') { const w = pick(WORDS); return start(w, `🔀 Unscramble: *${[...w].sort(() => Math.random() - 0.5).join('')}*`); }
    if (command === 'wordle') return start(pick(FIVE), '🟩 Guess the 5-letter word. You have 6 tries.');
    if (command === 'riddle') { const [q, a] = pick(RIDDLES); return start(a, `🧩 ${q}`); }
    if (command === 'guessflag') { const [flag, a] = pick(FLAGS); return start(a, `🏳️ Which country is this? ${flag}`); }
    if (command === 'wyr') return reply(pick(WYR));
    if (command === 'coin') return reply(`🪙 ${pick(['Heads', 'Tails'])}`);
    if (command === 'dice') return reply(`🎲 ${1 + Math.floor(Math.random() * 6)}`);
    if (command === 'random') { const max = Math.min(Number(arg) || 100, 1e12); return reply(`🎯 ${1 + Math.floor(Math.random() * max)}`); }
    if (command === 'pick') { const options = arg.split(/[,|]/).map((s) => s.trim()).filter(Boolean); return reply(options.length > 1 ? `👉 ${pick(options)}` : 'Usage: .pick tea, coffee, juice'); }
    if (command === 'slots') { const s = ['🍒', '🍋', '🔔', '⭐']; const r = [pick(s), pick(s), pick(s)]; return reply(`🎰 ${r.join(' ')}\n${new Set(r).size === 1 ? 'Jackpot!' : new Set(r).size === 2 ? 'Two of a kind' : 'Try again'}`); }
    if (command === 'rps') {
        const moves = ['rock', 'paper', 'scissors'];
        if (!moves.includes(arg)) return reply('Usage: .rps rock | paper | scissors');
        const bot = pick(moves);
        const result = (moves.indexOf(arg) - moves.indexOf(bot) + 3) % 3;
        return reply(`You: ${arg}\nBot: ${bot}\n${['Draw', 'You win', 'Bot wins'][result]}`);
    }
    return reply(`⏳ .${command} is not available yet.`);
}
async function handleGuess(sock, chatId, text) {
    const game = games.get(chatId);
    if (!game) return false;
    const guess = text.toLowerCase();
    const done = (t) => { games.delete(chatId); return sock.sendMessage(chatId, { text: t }); };
    if (guess === game.answer) await done(`✅ Correct: *${game.answer}*`);
    else if (--game.tries <= 0) await done(`❌ Out of tries. It was *${game.answer}*`);
    else {
        const marks = game.type === 'wordle' && guess.length === 5 ? [...guess].map((c, i) => c === game.answer[i] ? '🟩' : game.answer.includes(c) ? '🟨' : '⬛').join('') + '\n' : '';
        await sock.sendMessage(chatId, { text: `${marks}❌ Not yet. ${game.tries} tries left.` });
    }
    return true;
}
async function handleHint(sock, chatId) {
    const game = games.get(chatId);
    if (!game) return false;
    await sock.sendMessage(chatId, { text: `💡 Starts with *${game.answer[0]}*, ${game.answer.length} letters.` });
    return true;
}
async function handleGiveUp(sock, chatId) {
    const game = games.get(chatId);
    if (!game) return false;
    games.delete(chatId);
    await sock.sendMessage(chatId, { text: `The answer was *${game.answer}*` });
    return true;
}
module.exports = { startGame, clearGame, handleGameCommand, handleGuess, handleHint, handleGiveUp, handleAnswer: handleGuess };
