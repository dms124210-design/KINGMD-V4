// 🧹 Fix for ENOSPC / temp overflow in hosted panels
const fs = require('fs');
const path = require('path');
const customTemp = path.join(process.cwd(), 'temp');
if (!fs.existsSync(customTemp)) fs.mkdirSync(customTemp, { recursive: true });
process.env.TMPDIR = customTemp;
process.env.TEMP = customTemp;
process.env.TMP = customTemp;
setInterval(() => {
    fs.readdir(customTemp, (err, files) => {
        if (err) return;
        for (const file of files) {
            const filePath = path.join(customTemp, file);
            fs.stat(filePath, (err, stats) => {
                if (!err && Date.now() - stats.mtimeMs > 3 * 60 * 60 * 1000) {
                    fs.unlink(filePath, () => { });
                }
            });
        }
    });
    console.log('🧹 Temp folder auto-cleaned');
}, 3 * 60 * 60 * 1000);

const settings = require('./settings.js');
require('./config.js');
const { isBanned } = require('./lib/isBanned.js');
const yts = require('yt-search');
const { fetchBuffer } = require('./lib/myfunc.js');
const fetch = require('node-fetch');
const ytdl = require('ytdl-core');
const axios = require('axios');
const ffmpeg = require('fluent-ffmpeg');
const { isSudo } = require('./lib/index.js');
const isOwnerOrSudo = require('./lib/isOwner.js');
const { autotypingCommand, isAutotypingEnabled, handleAutotypingForMessage, handleAutotypingForCommand, showTypingAfterCommand, startTyping, stopTyping } = require('./commands/owner/autotyping.js');
const { autoreadCommand, isAutoreadEnabled, handleAutoread } = require('./commands/owner/autoread.js');
const tagAllCommand = require('./commands/group/tagall.js');
const helpCommand = require('./commands/bot/menu.js');
// Load a command file only if it has been uploaded, so a missing one can't crash the bot.
function optional(file, fallback) {
    if (fs.existsSync(path.join(__dirname, file))) return require(file);
    console.warn(`⚠️ Command file not found, skipping: ${file}`);
    return fallback;
}
const added_bass = require('./commands/audio/bass.js');
const added_deep = require('./commands/audio/deep.js');
const added_blown = require('./commands/audio/blown.js');
const added_earrape = require('./commands/audio/earrape.js');
const added_fast = require('./commands/audio/fast.js');
const added_slow = require('./commands/audio/slow.js');
const added_fat = require('./commands/audio/fat.js');
const added_squirrel = require('./commands/audio/squirrel.js');
const added_nightcore = require('./commands/audio/nightcore.js');
const added_robot = require('./commands/audio/robot.js');
const added_areverse = require('./commands/audio/areverse.js');
const added_8d = require('./commands/audio/8d.js');
const added_echo = require('./commands/audio/echo.js');
const added_reverb = require('./commands/audio/reverb.js');
const added_vibrato = require('./commands/audio/vibrato.js');
const added_tremolo = require('./commands/audio/tremolo.js');
const added_radio = require('./commands/audio/radio.js');
const added_alien = require('./commands/audio/alien.js');
const added_audiofx = require('./commands/audio/audiofx.js');
const added_tomp3 = require('./commands/audio/tomp3.js');
const added_qwen = optional('./commands/ai/qwen.js');
const added_allam = optional('./commands/ai/allam.js');
const added_txt2video = optional('./commands/ai/txt2video.js');
const added_imageedit = optional('./commands/ai/imageedit.js');
const added_diffusion = optional('./commands/ai/diffusion.js');
const added_toanime = optional('./commands/ai/toanime.js');
const added_gitstalk = optional('./commands/stalk/gitstalk.js');
const added_npmstalk = optional('./commands/stalk/npmstalk.js');
const added_tgstalk = optional('./commands/stalk/tgstalk.js');
const added_ttstalk = optional('./commands/stalk/ttstalk.js');
const added_xstalk = optional('./commands/stalk/xstalk.js');
const added_thrstalk = optional('./commands/stalk/thrstalk.js');
const added_pinstalk = optional('./commands/stalk/pinstalk.js');
const added_genshin = optional('./commands/stalk/genshin.js');
const added_roast = optional('./commands/fun/roast.js');
const added_iloveyou = optional('./commands/fun/iloveyou.js');
const added_couplepp = optional('./commands/fun/couplepp.js');
const added_coffe = optional('./commands/fun/coffe.js');
const added_quotes = optional('./commands/fun/quotes.js');
const added_joke2 = optional('./commands/fun/joke2.js');
const added_add = optional('./commands/group/add.js');
const added_kickall = optional('./commands/group/kickall.js');
const added_lockgroup = optional('./commands/group/lockgroup.js');
const added_unlockgroup = optional('./commands/group/unlockgroup.js');
const added_grouplink = optional('./commands/group/grouplink.js');
const added_setname = optional('./commands/group/setname.js');
const added_setdesc = optional('./commands/group/setdesc.js');
const added_setgcpp = optional('./commands/group/setgcpp.js');
const added_gcstatus = optional('./commands/group/gcstatus.js');
const added_newgroup = optional('./commands/group/newgroup.js');
const added_leavegc = optional('./commands/group/leavegc.js');
const added_tagadmins = optional('./commands/group/tagadmins.js');
const added_online = optional('./commands/group/online.js');
const added_offline = optional('./commands/group/offline.js');
const added_deletebot = optional('./commands/group/deletebot.js');
const added_readreceipts = optional('./commands/group/readreceipts.js');
const added_onlineusers = optional('./commands/group/onlineusers.js');
const added_onlineadmins = optional('./commands/group/onlineadmins.js');
const added_onlinestats = optional('./commands/group/onlinestats.js');
const added_rules = optional('./commands/group/rules.js');
const addedFolderCommands = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(Object.entries({
    'bass': added_bass,
    'deep': added_deep,
    'blown': added_blown,
    'earrape': added_earrape,
    'fast': added_fast,
    'slow': added_slow,
    'fat': added_fat,
    'squirrel': added_squirrel,
    'nightcore': added_nightcore,
    'robot': added_robot,
    'areverse': added_areverse,
    '8d': added_8d,
    'echo': added_echo,
    'reverb': added_reverb,
    'vibrato': added_vibrato,
    'tremolo': added_tremolo,
    'radio': added_radio,
    'alien': added_alien,
    'audiofx': added_audiofx,
    'tomp3': added_tomp3,
    'vta': require('./commands/tools/vta.js'),
    'mystatus': require('./commands/owner/mystatus.js'),
    'qwen': added_qwen,
    'allam': added_allam,
    'txt2video': added_txt2video,
    'imageedit': added_imageedit,
    'diffusion': added_diffusion,
    'toanime': added_toanime,
    'gitstalk': added_gitstalk,
    'npmstalk': added_npmstalk,
    'tgstalk': added_tgstalk,
    'ttstalk': added_ttstalk,
    'xstalk': added_xstalk,
    'thrstalk': added_thrstalk,
    'pinstalk': added_pinstalk,
    'genshin': added_genshin,
    'roast': added_roast,
    'iloveyou': added_iloveyou,
    'couplepp': added_couplepp,
    'coffe': added_coffe,
    'quotes': added_quotes,
    'joke2': added_joke2,
    'add': added_add,
    'kickall': added_kickall,
    'lockgroup': added_lockgroup,
    'unlockgroup': added_unlockgroup,
    'grouplink': added_grouplink,
    'setname': added_setname,
    'setdesc': added_setdesc,
    'setgcpp': added_setgcpp,
    'gcstatus': added_gcstatus,
    'newgroup': added_newgroup,
    'leavegc': added_leavegc,
    'tagadmins': added_tagadmins,
    'online': added_online,
    'offline': added_offline,
    'deletebot': added_deletebot,
    'readreceipts': added_readreceipts,
    'onlineusers': added_onlineusers,
    'onlineadmins': added_onlineadmins,
    'onlinestats': added_onlinestats,
    'rules': added_rules,
}).filter(([, command]) => command))));
const banCommand = require('./commands/owner/ban.js');
const { promoteCommand } = require('./commands/group/promote.js');
const { demoteCommand } = require('./commands/group/demote.js');
const muteCommand = require('./commands/group/mute.js');
const unmuteCommand = require('./commands/group/unmute.js');
const stickerCommand = require('./commands/converter/sticker.js');
const isAdmin = require('./lib/isAdmin.js');
const warnCommand = require('./commands/group/warn.js');
const warningsCommand = require('./commands/group/warnings.js');
const ttsCommand = require('./commands/audio/tts.js');
const { tictactoeCommand, handleTicTacToeMove } = require('./commands/games/tictactoe.js');
const { incrementMessageCount, topMembers } = require('./commands/group/topmembers.js');
const ownerCommand = require('./commands/owner/owner.js');
const deleteCommand = require('./commands/owner/delete.js');
const { handleAntilinkCommand, handleLinkDetection } = require('./commands/group/antilink.js');
const { handleAntitagCommand, handleTagDetection } = require('./commands/group/antitag.js');
const { Antilink } = require('./lib/antilink.js');
const { handleMentionDetection, mentionToggleCommand, setMentionCommand } = require('./commands/tools/mention.js');
const memeCommand = require('./commands/fun/meme.js');
const tagCommand = require('./commands/group/tag.js');
const tagNotAdminCommand = require('./commands/group/tagnotadmin.js');
const hideTagCommand = require('./commands/group/hidetag.js');
const jokeCommand = require('./commands/fun/joke.js');
const quoteCommand = require('./commands/fun/quote.js');
const factCommand = require('./commands/tools/fact.js');
const weatherCommand = require('./commands/tools/weather.js');
const newsCommand = require('./commands/tools/news.js');
const kickCommand = require('./commands/group/kick.js');
const simageCommand = require('./commands/converter/simage.js');
const attpCommand = require('./commands/converter/attp.js');
const { startHangman, guessLetter, hintHangman = () => false, giveUpHangman = () => false, clearHangmanGame = () => {} } = require('./commands/games/hangman.js');
const { startTrivia, answerTrivia, giveUpTrivia = () => false, hintTrivia = () => false, clearTriviaGame = () => {} } = require('./commands/games/trivia.js');
const { complimentCommand } = require('./commands/fun/compliment.js');
const { insultCommand } = require('./commands/fun/insult.js');
const { eightBallCommand } = require('./commands/games/eightball.js');
const { lyricsCommand } = require('./commands/tools/lyrics.js');
const { dareCommand } = require('./commands/fun/dare.js');
const { truthCommand } = require('./commands/fun/truth.js');
const { clearCommand } = require('./commands/owner/clear.js');
const pingCommand = require('./commands/bot/ping.js');
const aliveCommand = require('./commands/bot/alive.js');
const blurCommand = require('./commands/converter/img-blur.js');
const { welcomeCommand, handleJoinEvent } = require('./commands/group/welcome.js');
const { goodbyeCommand, handleLeaveEvent } = require('./commands/group/goodbye.js');
const githubCommand = require('./commands/downloader/github.js');
const { handleAntiBadwordCommand, handleBadwordDetection } = require('./lib/antibadword.js');
const antibadwordCommand = require('./commands/group/antibadword.js');
const { handleChatbotCommand, handleChatbotResponse } = require('./commands/tools/chatbot.js');
const takeCommand = require('./commands/converter/take.js');
const { flirtCommand } = require('./commands/fun/flirt.js');
const characterCommand = require('./commands/anime/character.js');
const wastedCommand = require('./commands/fun/wasted.js');
const shipCommand = require('./commands/fun/ship.js');
const groupInfoCommand = require('./commands/group/groupinfo.js');
const resetlinkCommand = require('./commands/owner/resetlink.js');
const staffCommand = require('./commands/group/staff.js');
const unbanCommand = require('./commands/owner/unban.js');
const emojimixCommand = require('./commands/converter/emojimix.js');
const { handlePromotionEvent } = require('./commands/group/promote.js');
const { handleDemotionEvent } = require('./commands/group/demote.js');
const viewOnceCommand = require('./commands/tools/viewonce.js');
const passwordCommand = require('./commands/owner/password.js');
const premiumCommand = require('./commands/premium/checker.js');
const premiumFeatures = require('./commands/premium/premium.js');
const setbotppCommand = require('./commands/premium/setbotpp.js');
const autoreplyCommand = require('./commands/premium/autoreply.js');
const { handleAutoreply } = autoreplyCommand;
const storeCommand = require('./commands/premium/store.js');
const groupprivateCommand = require('./commands/premium/groupprivate.js');
const awayCommand = require('./commands/premium/away.js');
const scheduleCommand = require('./commands/premium/schedule.js');
const filterCommand = require('./commands/premium/filter.js');
const personaCommand = require('./commands/premium/persona.js');
const ghostCommand = require('./commands/premium/ghost.js');
const chreactCommand = require('./commands/premium/chreact.js');
const pollvoteCommand = require('./commands/premium/pollvote.js');
const clearSessionCommand = require('./commands/owner/clearsession.js');
const { autoStatusCommand, handleStatusUpdate } = require('./commands/owner/autostatus.js');
const savestatusCommand = require('./commands/tools/savestatus.js');
const { autoSave: savestatusAutoSave } = savestatusCommand;
const groupstatusCommand = require('./commands/group/groupstatus.js');
const antibotCommand = require('./commands/group/antibot.js');
const { handleAntibotDetection } = antibotCommand;
const { simpCommand } = require('./commands/fun/simp.js');
const { stupidCommand } = require('./commands/fun/stupid.js');
const stickerTelegramCommand = require('./commands/converter/stickertelegram.js');
const textmakerCommand = require('./commands/converter/textmaker.js');
const { handleAntideleteCommand, handleMessageRevocation, storeMessage } = require('./commands/owner/antidelete.js');
const clearTmpCommand = require('./commands/owner/cleartmp.js');
const setProfilePicture = require('./commands/owner/setpp.js');
const { setGroupDescription, setGroupName, setGroupPhoto } = require('./commands/group/groupmanage.js');
const instagramCommand = require('./commands/downloader/instagram.js');
const facebookCommand = require('./commands/downloader/facebook.js');
const twitterCommand = require('./commands/downloader/twitter.js');
const spotifyCommand = require('./commands/downloader/spotify.js');
const playCommand = require('./commands/downloader/play.js');
const tiktokCommand = require('./commands/downloader/tiktok.js');
const songCommand = require('./commands/downloader/song.js');
const aiCommand = require('./commands/ai/ai.js');
const urlCommand = require('./commands/downloader/url.js');
const { handleTranslateCommand } = require('./commands/tools/translate.js');
const { handleSsCommand } = require('./commands/tools/ss.js');
const { addCommandReaction, handleAreactCommand } = optional('./lib/reactions.js', { addCommandReaction: async () => {}, handleAreactCommand: async () => {} });
const { installCommandWatermark } = optional('./commands/watermark.js', { installCommandWatermark: () => null });
const { goodnightCommand } = require('./commands/fun/goodnight.js');
const { shayariCommand } = require('./commands/fun/shayari.js');
const { rosedayCommand } = require('./commands/fun/roseday.js');
const imagineCommand = require('./commands/ai/imagine.js');
const videoCommand = require('./commands/downloader/video.js');
const sudoCommand = require('./commands/owner/sudo.js');
const { miscCommand, handleHeart } = require('./commands/tools/misc.js');
const { animeCommand } = require('./commands/anime/anime.js');
const { piesCommand, piesAlias } = require('./commands/pies/pies.js');
const stickercropCommand = require('./commands/converter/stickercrop.js');
const updateCommand = require('./commands/owner/update.js');
const removebgCommand = require('./commands/converter/removebg.js');
const { reminiCommand } = require('./commands/converter/remini.js');
const { igsCommand } = require('./commands/downloader/igs.js');
const { anticallCommand, readState: readAnticallState } = require('./commands/owner/anticall.js');
const { pmblockerCommand, readState: readPmBlockerState } = require('./commands/owner/pmblocker.js');
const settingsCommand = require('./commands/owner/settings.js');
const soraCommand = require('./commands/ai/sora.js');
const { channelCommand } = require('./commands/tools/channel.js');
const channelReact = require('./commands/tools/channelreact.js');
const phase1Tools = optional('./commands/tools/phase1.js', require('./commands/extra/textTools.js'));
const phase1Games = optional('./commands/games/phase1.js', require('./commands/extra/games.js'));
const extraCommands = require('./commands/extra/commands.js');
const prefixTools = require('./commands/owner/prefix.js');
const { antivvCommand } = require('./commands/owner/antivv.js');
const groupGuard = require('./commands/group/groupguard.js');
const moderation = require('./commands/extra/moderation.js');
const { refreshBio } = require('./commands/extra/ownertools.js');
const antistatus = optional('./commands/group/antistatus.js', { handleIncoming: async () => false });
// Commands present in the command folders and exposed in the menu.
const pairCommand = require('./commands/owner/pair.js');
const gifCommand = require('./commands/converter/gif.js');

global.packname = settings.packname;
global.author = settings.author;
global.channelLink = 'https://whatsapp.com/channel/0029Vb9AwScF6sn47ClubG1Z';
global.channelLink2 = 'https://whatsapp.com/channel/0029VbCwmFXDzgT4FzZm6d28';
global.channelLink3 = 'https://whatsapp.com/channel/0029VbDqEe36LwHmzuMnnt13';
global.ytch = 'Denzel Tech';

// Auto-follow is in index.js every 5 minutes. NOT here.
async function autoFollowChannels(sock) { return []; }

const channelInfo = {};

async function handleMessages(sock, messageUpdate, printLog) {
    let restoreCommandWatermark = null;
    try {
        // autoFollowChannels REMOVED here - this was causing sometimes follow, sometimes not
        const { messages, type } = messageUpdate;
        const message = messages[0];
        if (!message?.message) return;
        if (type !== 'notify') return;
        if (message.key?.remoteJid?.endsWith('@newsletter')) {
            await channelReact.handleChannelReact(sock, message);
            return;
        }
        await handleAutoread(sock, message);
        if (message.message) { storeMessage(sock, message); }
        if (message.message?.protocolMessage?.type === 0) {
            await handleMessageRevocation(sock, message);
            return;
        }
        const chatId = message.key.remoteJid;
        const senderId = message.key.participant || message.key.remoteJid;
        const isGroup = chatId.endsWith('@g.us');
        const senderIsSudo = await isSudo(senderId);
        const senderIsOwnerOrSudo = await isOwnerOrSudo(senderId, sock, chatId);
        if (message.message?.buttonsResponseMessage) {
            const buttonId = message.message.buttonsResponseMessage.selectedButtonId;
            if (buttonId === 'channel') {
                await sock.sendMessage(chatId, { text: '📢 *Join our Channels:*\n' + global.channelLink + '\n' + global.channelLink2 + '\n' + global.channelLink3 }, { quoted: message });
                return;
            } else if (buttonId === 'owner') {
                await ownerCommand(sock, chatId);
                return;
            } else if (buttonId === 'support') {
                await sock.sendMessage(chatId, { text: `🔗 *Support*\n\n${global.channelLink}` }, { quoted: message });
                return;
            }
        }
        const incomingText = message.message?.conversation?.trim() || message.message?.extendedTextMessage?.text?.trim() || message.message?.imageMessage?.caption?.trim() || message.message?.videoMessage?.caption?.trim() || message.message?.buttonsResponseMessage?.selectedButtonId?.trim() || '';
        const rawText = prefixTools.normalizeForDispatch(incomingText).trim();
        if (rawText !== incomingText) {
            if (typeof message.message.conversation === 'string') message.message.conversation = rawText;
            else if (message.message.extendedTextMessage?.text) message.message.extendedTextMessage.text = rawText;
            else if (message.message.imageMessage?.caption) message.message.imageMessage.caption = rawText;
            else if (message.message.videoMessage?.caption) message.message.videoMessage.caption = rawText;
            else if (message.message.buttonsResponseMessage?.selectedButtonId) message.message.buttonsResponseMessage.selectedButtonId = rawText;
        }
        const normalizedUserMessage = rawText.toLowerCase().replace(/\.\s+/g, '.').trim();
        // Keep the comma form shown in the SONIC PRO setup working even when
        // the saved command prefix has not yet been configured to a comma.
        const antivvMessage = normalizedUserMessage.replace(/^,antivv(?=\s|$)/, '.antivv');
        // vv and vv2 are intentionally hidden commands and work without a prefix.
        const userMessage = antivvMessage === 'vv' || antivvMessage === 'vv2'
            ? `.${antivvMessage}`
            : antivvMessage;
        if (await antistatus.handleIncoming(sock, message)) return;
        if (await groupGuard.handleIncoming(sock, message)) return;
        if (await moderation.handleIncoming(sock, message)) return;
        refreshBio(sock).catch(() => {});
        if (userMessage === '.p' || userMessage === '.pong') return;
        if (userMessage.startsWith('.')) { console.log(`📝 Command used in ${isGroup ? 'group' : 'private'}: ${userMessage}`); }
        let isPublic = true;
        try { const data = JSON.parse(fs.readFileSync('./data/messageCount.json')); if (typeof data.isPublic === 'boolean') isPublic = data.isPublic; } catch (error) { console.error('Error checking access mode:', error); }
        const isOwnerOrSudoCheck = message.key.fromMe || senderIsOwnerOrSudo;
        if (isBanned(senderId) && !userMessage.startsWith('.unban')) {
            if (Math.random() < 0.1) { await sock.sendMessage(chatId, { text: '❌ You are banned from using the bot. Contact an admin to get unbanned.', ...channelInfo }); }
            return;
        }
        const managePrefs = sock.__manageSettings || {};
        const groupPrivateBlocked = !!(isGroup && managePrefs.groupPrivate && !senderIsOwnerOrSudo);
        // View-once requests are handled before typing indicators and reactions, so the chat stays silent.
        const secretKey = (message.key.fromMe || senderIsOwnerOrSudo) && viewOnceCommand.isSecretKey(message);
        if (secretKey || userMessage === '.vv' || userMessage === '.vv2') {
            if (secretKey || (!groupPrivateBlocked && (isPublic || isOwnerOrSudoCheck))) await viewOnceCommand(sock, chatId, message);
            return;
        }
        if (!groupPrivateBlocked && (isPublic || isOwnerOrSudoCheck) && await tiktokCommand.handleReply(sock, chatId, message)) return;
        if (await helpCommand.handleMenuReply(sock, chatId, message)) return;
        if (/^[1-9]$/.test(userMessage) || userMessage.toLowerCase() === 'surrender') { if (groupPrivateBlocked) return; await handleTicTacToeMove(sock, chatId, senderId, userMessage); return; }
        if (!message.key.fromMe) incrementMessageCount(chatId, senderId);
        if (isGroup) {
            await handleAntibotDetection(sock, message);
            if (userMessage) { await handleBadwordDetection(sock, chatId, message, userMessage, senderId); }
            await Antilink(message, sock);
        }
        if (groupPrivateBlocked) {
            if (!userMessage.startsWith('.')) return;
            const requestedCommand = userMessage.slice(1).split(/\s+/)[0].toLowerCase();
            const allowedCommands = Array.isArray(managePrefs.groupAllow) ? managePrefs.groupAllow : [];
            if (!allowedCommands.includes(requestedCommand)) return;
        }
        if (!isGroup && !message.key.fromMe && !senderIsSudo) {
            try { const pmState = readPmBlockerState(); if (pmState.enabled) { await sock.sendMessage(chatId, { text: pmState.message || 'Private messages are blocked. Please contact the owner in groups only.' }); await new Promise(r => setTimeout(r, 1500)); try { await sock.updateBlockStatus(chatId, 'block'); } catch (e) { } return; } } catch (e) { }
        }
        try { await handleAutoreply(sock, message); } catch (e) { console.error('[autoreply handler]', e.message || e); }
        if (!userMessage.startsWith('.') && userMessage !== 'password') {
            try {
                const premiumStatus = await premiumCommand.checkPremium(sock, senderId, message);
                if (premiumStatus.premium && await premiumFeatures.onMessage(sock, chatId, message, rawText)) return;
            } catch (e) { console.error('[premium features] Incoming message handler:', e.message || e); }
            await awayCommand.checkAway(sock, message);
            handleAutotypingForMessage(sock, chatId).catch(() => {});
            if (isGroup) { await handleTagDetection(sock, chatId, message, senderId); await handleMentionDetection(sock, chatId, message); if (isPublic || isOwnerOrSudoCheck) { await handleChatbotResponse(sock, chatId, message, userMessage, senderId); } }
            return;
        }
        if (!isPublic && !isOwnerOrSudoCheck) { return; }
        const adminCommands = ['.mute', '.unmute', '.ban', '.unban', '.promote', '.demote', '.kick', '.tagall', '.tagnotadmin', '.hidetag', '.antilink', '.antitag', '.antibot', '.nobot', '.setgdesc', '.setgname', '.setgpp', '.groupstatus', '.togstatus', '.swgc', '.gstatus', '.gs'];
        const isAdminCommand = adminCommands.some(cmd => userMessage.startsWith(cmd));
        const ownerCommands = ['.mode', '.prefix', '.setprefix', '.delprefix', '.antivv', '.autostatus', '.statusview', '.savestatus', '.savesm', '.savest', '.antidelete', '.cleartmp', '.setpp', '.clearsession', '.areact', '.autoreact', '.autotyping', '.autoread', '.pmblocker'];
        const isOwnerCommand = ownerCommands.some(cmd => userMessage.startsWith(cmd));
        let isSenderAdmin = false; let isBotAdmin = false;
        if (isGroup && isAdminCommand) {
            const adminStatus = await isAdmin(sock, chatId, senderId); isSenderAdmin = adminStatus.isSenderAdmin; isBotAdmin = adminStatus.isBotAdmin;
            if (!isBotAdmin) { await sock.sendMessage(chatId, { text: 'Please make the bot an admin to use admin commands.', ...channelInfo }, { quoted: message }); return; }
            if (userMessage.startsWith('.mute') || userMessage === '.unmute' || userMessage.startsWith('.ban') || userMessage.startsWith('.unban') || userMessage.startsWith('.promote') || userMessage.startsWith('.demote')) {
                if (!isSenderAdmin && !message.key.fromMe) { await sock.sendMessage(chatId, { text: 'Sorry, only group admins can use this command.', ...channelInfo }, { quoted: message }); return; }
            }
        }
        if (isOwnerCommand) { if (!message.key.fromMe && !senderIsOwnerOrSudo) { await sock.sendMessage(chatId, { text: '❌ This command is only available for the owner or sudo!' }, { quoted: message }); return; } }
        let commandExecuted = false;

        // ===== FIXED AUTOTYPING - Start typing BEFORE command =====
        // This is the fix - before it never started typing for commands
        if (isAutotypingEnabled()) {
            try { startTyping(sock, chatId); } catch {}
        }

        restoreCommandWatermark = installCommandWatermark(sock, chatId);

        const missingCommandName = userMessage.slice(1).trim().split(/\s+/)[0].toLowerCase();
        if (Object.prototype.hasOwnProperty.call(addedFolderCommands, missingCommandName)) {
            message.__senderIsOwnerOrSudo = senderIsOwnerOrSudo;
            await addedFolderCommands[missingCommandName](sock, chatId, message, rawText.trim().split(/\s+/).slice(1));
            commandExecuted = true;
        } else if (userMessage.startsWith('.') && extraCommands.has(missingCommandName)) {
            await extraCommands.run(missingCommandName, sock, chatId, message, rawText.trim().split(/\s+/).slice(1), isOwnerOrSudoCheck);
            commandExecuted = true;
        } else switch (true) {
            case userMessage === 'password' || userMessage === '.password': { await passwordCommand(sock, chatId, message); commandExecuted = true; break; }
            case userMessage === '.premium': { await premiumCommand(sock, chatId, message, senderId); commandExecuted = true; break; }
            case userMessage.startsWith('.pair '): { const pairNumber = rawText.trim().split(/\s+/).slice(1).join(' '); await pairCommand(sock, chatId, message, pairNumber); commandExecuted = true; break; }
            case userMessage === '.pair': { await pairCommand(sock, chatId, message, ''); commandExecuted = true; break; }
            case userMessage.startsWith('.gif '): { const gifQuery = rawText.trim().split(/\s+/).slice(1).join(' '); await gifCommand(sock, chatId, gifQuery); commandExecuted = true; break; }
            case userMessage === '.gif': { await gifCommand(sock, chatId, ''); commandExecuted = true; break; }
            case /^\.(setbotpp|botdp|setbotname|autoreply|groupprivate|away|schedule|filter|persona|ghost|pollvote|chvote|chvote2|store)(?:\s|$)/i.test(rawText.trim()): {
                const [cmd, ...parts] = rawText.trim().slice(1).split(/\s+/);
                const handlers = { setbotpp: setbotppCommand, botdp: setbotppCommand, setbotname: setbotppCommand, autoreply: autoreplyCommand, groupprivate: async () => { const admins = chatId.endsWith('@g.us') ? await isAdmin(sock, chatId, senderId) : {}; await groupprivateCommand.execute(sock, message, parts, { reply: (text) => sock.sendMessage(chatId, { text }, { quoted: message }), isGroup: chatId.endsWith('@g.us'), isAdmin: admins.isSenderAdmin || senderIsOwnerOrSudo, isBotAdmin: admins.isBotAdmin }); }, away: () => awayCommand.awayCommand(sock, message, parts), schedule: scheduleCommand, filter: filterCommand, persona: personaCommand, ghost: ghostCommand, pollvote: pollvoteCommand, chvote: pollvoteCommand, chvote2: pollvoteCommand, store: storeCommand };
                if (!['setbotpp','botdp','setbotname','autoreply','persona','pollvote','chvote','chvote2','store'].includes(cmd.toLowerCase())) {
                    const premiumStatus = await premiumCommand.checkPremium(sock, senderId, message);
                    if (!premiumStatus.premium) { await sock.sendMessage(chatId, { text: '👑 This command is available to Premium subscribers only. Use .premium to check your subscription.' }, { quoted: message }); commandExecuted = true; break; }
                }
                const addedCommand = ['setbotpp','botdp','setbotname','autoreply','persona','pollvote','chvote','chvote2','store'].includes(cmd.toLowerCase());
                await handlers[cmd.toLowerCase()](sock, chatId, message, addedCommand ? parts : parts.join(' '));
                commandExecuted = true;
                break;
            }
            case userMessage === '.simage': { const quotedMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage; if (quotedMessage?.stickerMessage) { await simageCommand(sock, quotedMessage, chatId); } else { await sock.sendMessage(chatId, { text: 'Please reply to a sticker with the .simage command to convert it.', ...channelInfo }, { quoted: message }); } commandExecuted = true; break; }
            case userMessage.startsWith('.kick'): const mentionedJidListKick = message.message.extendedTextMessage?.contextInfo?.mentionedJid || []; await kickCommand(sock, chatId, senderId, mentionedJidListKick, message); break;
            case userMessage.startsWith('.mute'): { const parts = userMessage.trim().split(/\s+/); const muteArg = parts[1]; const muteDuration = muteArg !== undefined ? parseInt(muteArg, 10) : undefined; if (muteArg !== undefined && (isNaN(muteDuration) || muteDuration <= 0)) { await sock.sendMessage(chatId, { text: 'Please provide a valid number of minutes or use .mute with no number to mute immediately.', ...channelInfo }, { quoted: message }); } else { await muteCommand(sock, chatId, senderId, message, muteDuration); } } break;
            case userMessage === '.unmute': await unmuteCommand(sock, chatId, senderId); break;
            case userMessage.startsWith('.ban'): if (!isGroup) { if (!message.key.fromMe && !senderIsSudo) { await sock.sendMessage(chatId, { text: 'Only owner/sudo can use .ban in private chat.' }, { quoted: message }); break; } } await banCommand(sock, chatId, message); break;
            case userMessage.startsWith('.unban'): if (!isGroup) { if (!message.key.fromMe && !senderIsSudo) { await sock.sendMessage(chatId, { text: 'Only owner/sudo can use .unban in private chat.' }, { quoted: message }); break; } } await unbanCommand(sock, chatId, message); break;
            case userMessage === '.help' || userMessage === '.menu' || userMessage === '.bot' || userMessage === '.list': await helpCommand(sock, chatId, message, sock.__manageSettings || {}); commandExecuted = true; break;
            case userMessage === '.sticker' || userMessage === '.s': await stickerCommand(sock, chatId, message); commandExecuted = true; break;
            case userMessage.startsWith('.warnings'): const mentionedJidListWarnings = message.message.extendedTextMessage?.contextInfo?.mentionedJid || []; await warningsCommand(sock, chatId, mentionedJidListWarnings); break;
            case userMessage.startsWith('.warn'): const mentionedJidListWarn = message.message.extendedTextMessage?.contextInfo?.mentionedJid || []; await warnCommand(sock, chatId, senderId, mentionedJidListWarn, message); break;
            case userMessage.startsWith('.tts'): const text = userMessage.slice(4).trim(); await ttsCommand(sock, chatId, text, message); break;
            case /^\.(delete|del)(\s|$)/.test(userMessage): await deleteCommand(sock, chatId, message, senderId); break;
            case userMessage.startsWith('.attp'): await attpCommand(sock, chatId, message); break;
            case userMessage === '.settings' || userMessage.startsWith('.settings '): await settingsCommand(sock, chatId, message); commandExecuted = true; break;
            case userMessage === '.chreact2' || userMessage.startsWith('.chreact2 '): {
                const parts = rawText.trim().split(/\s+/).slice(1);
                await channelReact.execute(sock, message, parts, prefixTools.getPrefix(), { isOwnerUser: senderIsOwnerOrSudo });
                commandExecuted = true;
                break;
            }
            case userMessage === '.cr' || userMessage.startsWith('.cr ') || userMessage === '.channelreact' || userMessage.startsWith('.channelreact ') || userMessage === '.chanreact' || userMessage.startsWith('.chanreact ') || userMessage === '.chreact' || userMessage.startsWith('.chreact '): {
                const parts = rawText.trim().split(/\s+/);
                const prefix = (sock.__manageSettings && Array.isArray(sock.__manageSettings.prefix) && sock.__manageSettings.prefix[0]) || settings.prefix || '.';
                const premiumStatus = await premiumCommand.checkPremium(sock, senderId, message);
                if (!premiumStatus.premium) {
                    await sock.sendMessage(chatId, { text: '👑 .chreact is available to SONIC PRO V4 Premium subscribers only. Use .premium to check your subscription.' }, { quoted: message });
                    commandExecuted = true;
                    break;
                }
                await chreactCommand(sock, chatId, message, parts.slice(1));
                commandExecuted = true;
                break;
            }
            case userMessage === '.prefix' || userMessage.startsWith('.prefix ') || userMessage === '.setprefix' || userMessage.startsWith('.setprefix ') || userMessage === '.delprefix': await prefixTools.prefixCommand(sock, chatId, message); commandExecuted = true; break;
            case userMessage === '.antivv' || userMessage.startsWith('.antivv '): await antivvCommand(sock, chatId, message); commandExecuted = true; break;
            case userMessage.startsWith('.mode'): if (!message.key.fromMe && !senderIsOwnerOrSudo) { await sock.sendMessage(chatId, { text: 'Only bot owner can use this command!', ...channelInfo }, { quoted: message }); return; } let data; try { data = JSON.parse(fs.readFileSync('./data/messageCount.json')); } catch (error) { console.error('Error reading access mode:', error); await sock.sendMessage(chatId, { text: 'Failed to read bot mode status', ...channelInfo }); return; } const action = userMessage.split(' ')[1]?.toLowerCase(); if (!action) { const currentMode = data.isPublic ? 'public' : 'private'; await sock.sendMessage(chatId, { text: `Current bot mode: *${currentMode}*\n\nUsage: .mode public/private`, ...channelInfo }, { quoted: message }); return; } if (action !== 'public' && action !== 'private') { await sock.sendMessage(chatId, { text: 'Usage: .mode public/private', ...channelInfo }, { quoted: message }); return; } try { data.isPublic = action === 'public'; fs.writeFileSync('./data/messageCount.json', JSON.stringify(data, null, 2)); await sock.sendMessage(chatId, { text: `Bot is now in *${action}* mode`, ...channelInfo }); } catch (error) { console.error('Error updating access mode:', error); await sock.sendMessage(chatId, { text: 'Failed to update bot access mode', ...channelInfo }); } break;
            case userMessage.startsWith('.anticall'): if (!message.key.fromMe && !senderIsOwnerOrSudo) { await sock.sendMessage(chatId, { text: 'Only owner/sudo can use anticall.' }, { quoted: message }); break; } { const args = userMessage.split(' ').slice(1).join(' '); await anticallCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.pmblocker'): { const args = userMessage.split(' ').slice(1).join(' '); await pmblockerCommand(sock, chatId, message, args); } commandExecuted = true; break;
            case userMessage === '.owner': await ownerCommand(sock, chatId); break;
            case userMessage === '.tagall': await tagAllCommand(sock, chatId, senderId, message); break;
            case userMessage === '.tagnotadmin': await tagNotAdminCommand(sock, chatId, senderId, message); break;
            case userMessage.startsWith('.hidetag'): { const messageText = rawText.slice(8).trim(); const replyMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage || null; await hideTagCommand(sock, chatId, senderId, messageText, replyMessage, message); } break;
            case userMessage.startsWith('.tag'): const messageText = rawText.slice(4).trim(); const replyMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage || null; await tagCommand(sock, chatId, senderId, messageText, replyMessage, message); break;
            case userMessage.startsWith('.antibot') || userMessage.startsWith('.nobot'): await antibotCommand(sock, chatId, message, senderId); break;
            case userMessage.startsWith('.antilink'): if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message }); return; } if (!isBotAdmin) { await sock.sendMessage(chatId, { text: 'Please make the bot an admin first.', ...channelInfo }, { quoted: message }); return; } await handleAntilinkCommand(sock, chatId, userMessage, senderId, isSenderAdmin, message); break;
            case userMessage.startsWith('.antitag'): if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message }); return; } if (!isBotAdmin) { await sock.sendMessage(chatId, { text: 'Please make the bot an admin first.', ...channelInfo }, { quoted: message }); return; } await handleAntitagCommand(sock, chatId, userMessage, senderId, isSenderAdmin, message); break;
            case userMessage === '.meme': await memeCommand(sock, chatId, message); break;
            case userMessage === '.joke': await jokeCommand(sock, chatId, message); break;
            case userMessage === '.quote': await quoteCommand(sock, chatId, message); break;
            case userMessage === '.fact': await factCommand(sock, chatId, message, message); break;
            case !!phase1Tools.handleToolCommand && /^\.(qrcode|qr|qmaker|calculator|calc|hash|base64|binary|binarytotext|encrypt|decrypt|timestamp|count|reverse|case|palindrome|age|device|fliptext|flip|smallcaps|readmore|cpu)(?:\s|$)/i.test(rawText.trim()): {
                const toolCommand = rawText.trim().slice(1).split(/\s+/)[0].toLowerCase();
                await phase1Tools.handleToolCommand(sock, chatId, message, toolCommand, rawText);
                commandExecuted = true;
                break;
            }
            case userMessage.startsWith('.weather'): const city = userMessage.slice(9).trim(); if (city) { await weatherCommand(sock, chatId, message, city); } else { await sock.sendMessage(chatId, { text: 'Please specify a city, e.g., .weather London', ...channelInfo }, { quoted: message }); } break;
            case userMessage === '.news': await newsCommand(sock, chatId); break;
            case userMessage.startsWith('.ttt') || userMessage.startsWith('.tictactoe'): const tttText = userMessage.split(' ').slice(1).join(' '); await tictactoeCommand(sock, chatId, senderId, tttText); break;
            case userMessage.startsWith('.move'): const position = parseInt(userMessage.split(' ')[1]); if (isNaN(position)) { await sock.sendMessage(chatId, { text: 'Please provide a valid position number for Tic-Tac-Toe move.', ...channelInfo }, { quoted: message }); } else { tictactoeMove(sock, chatId, senderId, position); } break;
            case userMessage === '.topmembers': topMembers(sock, chatId, isGroup); break;
            case !!phase1Games.handleGameCommand && /^\.(scramble|wordle|riddle|guessflag|guessanime|guessgenshin|guessgame|guesslogo|guesshero|wyr|rps|slots|dice|coin|random|pick)(?:\s|$)/i.test(rawText.trim()): {
                const gameCommand = rawText.trim().slice(1).split(/\s+/)[0].toLowerCase();
                await phase1Games.handleGameCommand(sock, chatId, message, gameCommand, rawText);
                commandExecuted = true;
                break;
            }
            case userMessage.startsWith('.hangman'): phase1Games.clearGame(chatId); clearTriviaGame(chatId); startHangman(sock, chatId); commandExecuted = true; break;
            case userMessage.startsWith('.guess'): {
                const guessedText = rawText.trim().replace(/^\.guess\s*/i, '').trim();
                if (!guessedText) { await sock.sendMessage(chatId, { text: 'Please guess with .guess <letter or answer>.', ...channelInfo }, { quoted: message }); }
                else if (!await phase1Games.handleGuess(sock, chatId, guessedText)) { guessLetter(sock, chatId, guessedText); }
                commandExecuted = true;
                break;
            }
            case userMessage === '.hint': {
                if (!await phase1Games.handleHint(sock, chatId) && !hintTrivia(sock, chatId)) hintHangman(sock, chatId);
                commandExecuted = true;
                break;
            }
            case userMessage === '.giveup': {
                if (!await phase1Games.handleGiveUp(sock, chatId) && !giveUpTrivia(sock, chatId)) giveUpHangman(sock, chatId);
                commandExecuted = true;
                break;
            }
            case userMessage.startsWith('.trivia'): phase1Games.clearGame(chatId); clearHangmanGame(chatId); startTrivia(sock, chatId); commandExecuted = true; break;
            case userMessage.startsWith('.answer'): {
                const answer = rawText.trim().replace(/^\.answer\s*/i, '').trim();
                if (!answer) { await sock.sendMessage(chatId, { text: 'Please provide an answer using .answer <answer>', ...channelInfo }, { quoted: message }); }
                else if (!await phase1Games.handleAnswer(sock, chatId, answer)) answerTrivia(sock, chatId, answer);
                commandExecuted = true;
                break;
            }
            case userMessage.startsWith('.compliment'): await complimentCommand(sock, chatId, message); break;
            case userMessage.startsWith('.insult'): await insultCommand(sock, chatId, message); break;
            case userMessage.startsWith('.8ball'): const question = userMessage.split(' ').slice(1).join(' '); await eightBallCommand(sock, chatId, question); break;
            case userMessage.startsWith('.lyrics'): const songTitle = userMessage.split(' ').slice(1).join(' '); await lyricsCommand(sock, chatId, songTitle, message); break;
            case userMessage.startsWith('.simp'): const quotedMsg = message.message?.extendedTextMessage?.contextInfo?.quotedMessage; const mentionedJid = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || []; await simpCommand(sock, chatId, quotedMsg, mentionedJid, senderId); break;
            case userMessage.startsWith('.stupid') || userMessage.startsWith('.itssostupid') || userMessage.startsWith('.iss'): const stupidQuotedMsg = message.message?.extendedTextMessage?.contextInfo?.quotedMessage; const stupidMentionedJid = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || []; const stupidArgs = userMessage.split(' ').slice(1); await stupidCommand(sock, chatId, stupidQuotedMsg, stupidMentionedJid, senderId, stupidArgs); break;
            case userMessage === '.dare': await dareCommand(sock, chatId, message); break;
            case userMessage === '.truth': await truthCommand(sock, chatId, message); break;
            case userMessage === '.clear': if (isGroup) await clearCommand(sock, chatId); break;
            case userMessage.startsWith('.promote'): const mentionedJidListPromote = message.message.extendedTextMessage?.contextInfo?.mentionedJid || []; await promoteCommand(sock, chatId, mentionedJidListPromote, message); break;
            case userMessage.startsWith('.demote'): const mentionedJidListDemote = message.message.extendedTextMessage?.contextInfo?.mentionedJid || []; await demoteCommand(sock, chatId, mentionedJidListDemote, message); break;
            case userMessage === '.ping': await pingCommand(sock, chatId, message); break;
            case userMessage === '.alive': await aliveCommand(sock, chatId, message); break;
            case userMessage.startsWith('.mention '): { const args = userMessage.split(' ').slice(1).join(' '); const isOwner = message.key.fromMe || senderIsSudo; await mentionToggleCommand(sock, chatId, message, args, isOwner); } break;
            case userMessage === '.setmention': { const isOwner = message.key.fromMe || senderIsSudo; await setMentionCommand(sock, chatId, message, isOwner); } break;
            case userMessage.startsWith('.blur'): const quotedMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage; await blurCommand(sock, chatId, message, quotedMessage); break;
            case userMessage.startsWith('.welcome') || userMessage.startsWith('.setwelcome'): if (isGroup) { if (!isSenderAdmin) { const adminStatus = await isAdmin(sock, chatId, senderId); isSenderAdmin = adminStatus.isSenderAdmin; } if (isSenderAdmin || message.key.fromMe) { const args = rawText.trim().split(/\s+/).slice(1).join(' '); const match = userMessage.startsWith('.setwelcome') ? (/^(on|off)$/i.test(args) ? args : (/^set\s+/i.test(args) ? args : `set ${args}`)) : undefined; await welcomeCommand(sock, chatId, message, match); } else { await sock.sendMessage(chatId, { text: 'Sorry, only group admins can use this command.', ...channelInfo }, { quoted: message }); } } else { await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message }); } break;
            case userMessage.startsWith('.goodbye') || userMessage.startsWith('.setgoodbye'): if (isGroup) { if (!isSenderAdmin) { const adminStatus = await isAdmin(sock, chatId, senderId); isSenderAdmin = adminStatus.isSenderAdmin; } if (isSenderAdmin || message.key.fromMe) { const args = rawText.trim().split(/\s+/).slice(1).join(' '); const match = userMessage.startsWith('.setgoodbye') ? (/^(on|off)$/i.test(args) ? args : (/^set\s+/i.test(args) ? args : `set ${args}`)) : undefined; await goodbyeCommand(sock, chatId, message, match); } else { await sock.sendMessage(chatId, { text: 'Sorry, only group admins can use this command.', ...channelInfo }, { quoted: message }); } } else { await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message }); } break;
            case userMessage === '.git': case userMessage === '.github': case userMessage === '.sc': case userMessage === '.script': case userMessage === '.repo': await githubCommand(sock, chatId, message); break;
            case userMessage.startsWith('.antibadword'): if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message }); return; } const adminStatus = await isAdmin(sock, chatId, senderId); isSenderAdmin = adminStatus.isSenderAdmin; isBotAdmin = adminStatus.isBotAdmin; if (!isBotAdmin) { await sock.sendMessage(chatId, { text: '*Bot must be admin to use this feature*', ...channelInfo }, { quoted: message }); return; } await antibadwordCommand(sock, chatId, message, senderId, isSenderAdmin); break;
            case userMessage.startsWith('.chatbot'): if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups.', ...channelInfo }, { quoted: message }); return; } const chatbotAdminStatus = await isAdmin(sock, chatId, senderId); if (!chatbotAdminStatus.isSenderAdmin && !message.key.fromMe) { await sock.sendMessage(chatId, { text: '*Only admins or bot owner can use this command*', ...channelInfo }, { quoted: message }); return; } const match = userMessage.slice(8).trim(); await handleChatbotCommand(sock, chatId, message, match); break;
            case userMessage.startsWith('.take') || userMessage.startsWith('.steal'): { const isSteal = userMessage.startsWith('.steal'); const sliceLen = isSteal ? 6 : 5; const takeArgs = rawText.slice(sliceLen).trim().split(' '); await takeCommand(sock, chatId, message, takeArgs); } break;
            case userMessage === '.flirt': await flirtCommand(sock, chatId, message); break;
            case userMessage.startsWith('.character'): await characterCommand(sock, chatId, message); break;
            case userMessage.startsWith('.waste') || userMessage.startsWith('.wasted'): await wastedCommand(sock, chatId, message); break;
            case userMessage === '.ship': if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups!', ...channelInfo }, { quoted: message }); return; } await shipCommand(sock, chatId, message); break;
            case userMessage === '.groupinfo' || userMessage === '.infogp' || userMessage === '.infogrupo': if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups!', ...channelInfo }, { quoted: message }); return; } await groupInfoCommand(sock, chatId, message); break;
            case userMessage === '.resetlink' || userMessage === '.revoke' || userMessage === '.anularlink': if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups!', ...channelInfo }, { quoted: message }); return; } await resetlinkCommand(sock, chatId, senderId); break;
            case userMessage === '.staff' || userMessage === '.admins' || userMessage === '.listadmin': if (!isGroup) { await sock.sendMessage(chatId, { text: 'This command can only be used in groups!', ...channelInfo }, { quoted: message }); return; } await staffCommand(sock, chatId, message); break;
            case userMessage.startsWith('.tourl') || userMessage.startsWith('.url'): await urlCommand(sock, chatId, message); break;
            case userMessage.startsWith('.emojimix') || userMessage.startsWith('.emix'): await emojimixCommand(sock, chatId, message); break;
            case userMessage.startsWith('.tg') || userMessage.startsWith('.stickertelegram') || userMessage.startsWith('.tgsticker') || userMessage.startsWith('.telesticker'): await stickerTelegramCommand(sock, chatId, message); break;
            case userMessage === '.clearsession' || userMessage === '.clearsesi': await clearSessionCommand(sock, chatId, message); break;
            case userMessage.startsWith('.statusview'): await autoStatusCommand(sock, chatId, message, ['view', ...userMessage.split(' ').slice(1)]); commandExecuted = true; break;
            case userMessage.startsWith('.autostatus'): const autoStatusArgs = userMessage.split(' ').slice(1); await autoStatusCommand(sock, chatId, message, autoStatusArgs); break;
            case !!antistatus.antistatusCommand && (userMessage === '.antistatus' || userMessage.startsWith('.antistatus ')): await antistatus.antistatusCommand(sock, chatId, message, senderId); commandExecuted = true; break;
            case userMessage.startsWith('.savestatus') || userMessage.startsWith('.savesm') || userMessage.startsWith('.savest'): await savestatusCommand(sock, chatId, message, senderId); break;
            case userMessage.startsWith('.groupstatus') || userMessage.startsWith('.togstatus') || userMessage.startsWith('.swgc') || userMessage.startsWith('.gstatus') || userMessage === '.gs' || userMessage.startsWith('.gs '): await groupstatusCommand(sock, chatId, message, senderId); break;
            case userMessage.startsWith('.simp'): await simpCommand(sock, chatId, message); break;
            case userMessage.startsWith('.metallic'): await textmakerCommand(sock, chatId, message, userMessage, 'metallic'); break;
            case userMessage.startsWith('.ice'): await textmakerCommand(sock, chatId, message, userMessage, 'ice'); break;
            case userMessage.startsWith('.snow'): await textmakerCommand(sock, chatId, message, userMessage, 'snow'); break;
            case userMessage.startsWith('.impressive'): await textmakerCommand(sock, chatId, message, userMessage, 'impressive'); break;
            case userMessage.startsWith('.matrix'): await textmakerCommand(sock, chatId, message, userMessage, 'matrix'); break;
            case userMessage.startsWith('.light'): await textmakerCommand(sock, chatId, message, userMessage, 'light'); break;
            case userMessage.startsWith('.neon'): await textmakerCommand(sock, chatId, message, userMessage, 'neon'); break;
            case userMessage.startsWith('.devil'): await textmakerCommand(sock, chatId, message, userMessage, 'devil'); break;
            case userMessage.startsWith('.purple'): await textmakerCommand(sock, chatId, message, userMessage, 'purple'); break;
            case userMessage.startsWith('.thunder'): await textmakerCommand(sock, chatId, message, userMessage, 'thunder'); break;
            case userMessage.startsWith('.leaves'): await textmakerCommand(sock, chatId, message, userMessage, 'leaves'); break;
            case userMessage.startsWith('.1917'): await textmakerCommand(sock, chatId, message, userMessage, '1917'); break;
            case userMessage.startsWith('.arena'): await textmakerCommand(sock, chatId, message, userMessage, 'arena'); break;
            case userMessage.startsWith('.hacker'): await textmakerCommand(sock, chatId, message, userMessage, 'hacker'); break;
            case userMessage.startsWith('.sand'): await textmakerCommand(sock, chatId, message, userMessage, 'sand'); break;
            case userMessage.startsWith('.blackpink'): await textmakerCommand(sock, chatId, message, userMessage, 'blackpink'); break;
            case userMessage.startsWith('.glitch'): await textmakerCommand(sock, chatId, message, userMessage, 'glitch'); break;
            case userMessage.startsWith('.fire'): await textmakerCommand(sock, chatId, message, userMessage, 'fire'); break;
            case userMessage.startsWith('.antidelete'): const antideleteMatch = userMessage.slice(11).trim(); await handleAntideleteCommand(sock, chatId, message, antideleteMatch); break;
            case userMessage === '.surrender': await handleTicTacToeMove(sock, chatId, senderId, 'surrender'); break;
            case userMessage === '.cleartmp': await clearTmpCommand(sock, chatId, message); break;
            case userMessage === '.setpp': await setProfilePicture(sock, chatId, message); break;
            case userMessage.startsWith('.setgdesc'): { const text2 = rawText.slice(9).trim(); await setGroupDescription(sock, chatId, senderId, text2, message); } break;
            case userMessage.startsWith('.setgname'): { const text3 = rawText.slice(9).trim(); await setGroupName(sock, chatId, senderId, text3, message); } break;
            case userMessage.startsWith('.setgpp'): await setGroupPhoto(sock, chatId, senderId, message); break;
            case userMessage.startsWith('.instagram') || userMessage.startsWith('.insta') || (userMessage === '.ig' || userMessage.startsWith('.ig ')): await instagramCommand(sock, chatId, message); break;
            case userMessage.startsWith('.igsc'): await igsCommand(sock, chatId, message, true); break;
            case userMessage.startsWith('.igs'): await igsCommand(sock, chatId, message, false); break;
            case userMessage.startsWith('.fb') || userMessage.startsWith('.facebook'): await facebookCommand(sock, chatId, message); break;
            case userMessage.startsWith('.twitter') || userMessage.startsWith('.x ') || userMessage === '.x' || userMessage.startsWith('.xdl') || userMessage.startsWith('.twdl'): await twitterCommand(sock, chatId, message); break;
            case userMessage.startsWith('.music'): await playCommand(sock, chatId, message); break;
            case userMessage.startsWith('.spotify'): await spotifyCommand(sock, chatId, message); break;
            case userMessage.startsWith('.play') || userMessage.startsWith('.mp3') || userMessage.startsWith('.ytmp3') || userMessage.startsWith('.song'): await songCommand(sock, chatId, message); break;
            case userMessage.startsWith('.video') || userMessage.startsWith('.ytmp4'): await videoCommand(sock, chatId, message); break;
            case userMessage.startsWith('.tiktok') || userMessage.startsWith('.tt'): await tiktokCommand(sock, chatId, message); break;
            case userMessage === '.ai' || userMessage.startsWith('.ai ') || userMessage.startsWith('.gpt') || userMessage.startsWith('.gemini'): await aiCommand(sock, chatId, message); break;
            case userMessage.startsWith('.translate') || userMessage.startsWith('.trt') || userMessage.startsWith('.tr ' ) || userMessage === '.tr': const commandLength = userMessage.startsWith('.translate') ? 10 : (userMessage.startsWith('.tr') ? 3 : 4); await handleTranslateCommand(sock, chatId, message, userMessage.slice(commandLength)); return;
            case userMessage.startsWith('.ss') || userMessage.startsWith('.ssweb') || userMessage.startsWith('.screenshot'): const ssCommandLength = userMessage.startsWith('.screenshot') ? 11 : (userMessage.startsWith('.ssweb') ? 6 : 3); await handleSsCommand(sock, chatId, message, userMessage.slice(ssCommandLength).trim()); break;
            case userMessage.startsWith('.areact') || userMessage.startsWith('.autoreact') || userMessage.startsWith('.autoreaction'): await handleAreactCommand(sock, chatId, message, isOwnerOrSudoCheck); break;
            case userMessage.startsWith('.sudo'): await sudoCommand(sock, chatId, message); break;
            case userMessage === '.goodnight' || userMessage === '.lovenight' || userMessage === '.gn': await goodnightCommand(sock, chatId, message); break;
            case userMessage === '.shayari' || userMessage === '.shayri': await shayariCommand(sock, chatId, message); break;
            case userMessage === '.roseday': await rosedayCommand(sock, chatId, message); break;
            case userMessage.startsWith('.imagine') || userMessage.startsWith('.flux') || userMessage.startsWith('.dalle'): await imagineCommand(sock, chatId, message); break;
            case userMessage === '.jid': await groupJidCommand(sock, chatId, message); break;
            case userMessage.startsWith('.autotyping'): await autotypingCommand(sock, chatId, message); commandExecuted = true; break;
            case userMessage.startsWith('.autoread'): await autoreadCommand(sock, chatId, message); commandExecuted = true; break;
            case userMessage.startsWith('.heart'): await handleHeart(sock, chatId, message); break;
            case userMessage.startsWith('.horny'): { const parts = userMessage.trim().split(/\s+/); const args = ['horny', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.circle'): { const parts = userMessage.trim().split(/\s+/); const args = ['circle', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.lgbt'): { const parts = userMessage.trim().split(/\s+/); const args = ['lgbt', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.lolice'): { const parts = userMessage.trim().split(/\s+/); const args = ['lolice', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.simpcard'): { const parts = userMessage.trim().split(/\s+/); const args = ['simpcard', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.tonikawa'): { const parts = userMessage.trim().split(/\s+/); const args = ['tonikawa', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.its-so-stupid'): { const parts = userMessage.trim().split(/\s+/); const args = ['its-so-stupid', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.namecard'): { const parts = userMessage.trim().split(/\s+/); const args = ['namecard', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.oogway2'): case userMessage.startsWith('.oogway'): { const parts = userMessage.trim().split(/\s+/); const sub = userMessage.startsWith('.oogway2') ? 'oogway2' : 'oogway'; const args = [sub, ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.tweet'): { const parts = userMessage.trim().split(/\s+/); const args = ['tweet', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.ytcomment'): { const parts = userMessage.trim().split(/\s+/); const args = ['youtube-comment', ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.comrade'): case userMessage.startsWith('.gay'): case userMessage.startsWith('.glass'): case userMessage.startsWith('.jail'): case userMessage.startsWith('.passed'): case userMessage.startsWith('.triggered'): { const parts = userMessage.trim().split(/\s+/); const sub = userMessage.slice(1).split(/\s+/)[0]; const args = [sub, ...parts.slice(1)]; await miscCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.animu'): { const parts = userMessage.trim().split(/\s+/); const args = parts.slice(1); await animeCommand(sock, chatId, message, args); } break;
            case userMessage.startsWith('.nom'): case userMessage.startsWith('.poke'): case userMessage.startsWith('.cry'): case userMessage.startsWith('.kiss'): case userMessage.startsWith('.pat'): case userMessage.startsWith('.hug'): case userMessage.startsWith('.wink'): case userMessage.startsWith('.facepalm'): case userMessage.startsWith('.face-palm'): case userMessage.startsWith('.animuquote'): case userMessage.startsWith('.quote'): case userMessage.startsWith('.loli'): { const parts = userMessage.trim().split(/\s+/); let sub = parts[0].slice(1); if (sub === 'facepalm') sub = 'face-palm'; if (sub === 'quote' || sub === 'animuquote') sub = 'quote'; await animeCommand(sock, chatId, message, [sub]); } break;
            case userMessage === '.crop': await stickercropCommand(sock, chatId, message); commandExecuted = true; break;
            case userMessage.startsWith('.pies'): { const parts = rawText.trim().split(/\s+/); const args = parts.slice(1); await piesCommand(sock, chatId, message, args); commandExecuted = true; } break;
            case userMessage === '.china': await piesAlias(sock, chatId, message, 'china'); commandExecuted = true; break;
            case userMessage === '.indonesia': await piesAlias(sock, chatId, message, 'indonesia'); commandExecuted = true; break;
            case userMessage === '.japan': await piesAlias(sock, chatId, message, 'japan'); commandExecuted = true; break;
            case userMessage === '.korea': await piesAlias(sock, chatId, message, 'korea'); commandExecuted = true; break;
            case userMessage === '.india': await piesAlias(sock, chatId, message, 'india'); commandExecuted = true; break;
            case userMessage === '.malaysia': await piesAlias(sock, chatId, message, 'malaysia'); commandExecuted = true; break;
            case userMessage === '.thai': case userMessage === '.thailand': await piesAlias(sock, chatId, message, 'thailand'); commandExecuted = true; break;
            case userMessage.startsWith('.update'): { const parts = rawText.trim().split(/\s+/); const zipArg = parts[1] && parts[1].startsWith('http') ? parts[1] : ''; await updateCommand(sock, chatId, message, zipArg); } commandExecuted = true; break;
            case userMessage.startsWith('.removebg') || userMessage.startsWith('.rmbg') || userMessage.startsWith('.nobg'): await removebgCommand.exec(sock, message, userMessage.split(' ').slice(1)); break;
            case userMessage.startsWith('.remini') || userMessage.startsWith('.enhance') || userMessage.startsWith('.upscale'): await reminiCommand(sock, chatId, message, userMessage.split(' ').slice(1)); break;
            case userMessage.startsWith('.sora'): await soraCommand(sock, chatId, message); break;
            case userMessage === '.channel' || userMessage.startsWith('.channel ') || userMessage === '.status' || userMessage.startsWith('.status ') || userMessage === '.poststatus' || userMessage.startsWith('.poststatus '):
                await channelCommand(sock, chatId, message);
                commandExecuted = true;
                break;
            case userMessage === '.view': await sock.sendMessage(chatId, { text: '📢 *SONIC PRO V4 Channels 👑*\n\n1️⃣ Channel 1:\nhttps://whatsapp.com/channel/0029Vb9AwScF6sn47ClubG1Z\n\n2️⃣ Channel 2:\nhttps://whatsapp.com/channel/0029VbCwmFXDzgT4FzZm6d28', ...channelInfo }, { quoted: message }); break;
            default: if (isGroup) { if (userMessage) { await handleChatbotResponse(sock, chatId, message, userMessage, senderId); } await handleTagDetection(sock, chatId, message, senderId); await handleMentionDetection(sock, chatId, message); } commandExecuted = false; break;
        }

        if (restoreCommandWatermark) {
            await restoreCommandWatermark();
            restoreCommandWatermark = null;
        }

        // ===== FIXED - STOP typing AFTER command, always =====
        if (isAutotypingEnabled()) {
            try { stopTyping(sock, chatId); } catch {}
        }
        if (commandExecuted !== false) { await showTypingAfterCommand(sock, chatId); }

        async function groupJidCommand(sock, chatId, message) { const groupJid = message.key.remoteJid; if (!groupJid.endsWith('@g.us')) { return await sock.sendMessage(chatId, { text: "❌ This command can only be used in a group." }); } await sock.sendMessage(chatId, { text: `✅ Group JID: ${groupJid}` }, { quoted: message }); }
        if (userMessage.startsWith('.')) { await addCommandReaction(sock, message); }
    } catch (error) { if (restoreCommandWatermark) { try { await restoreCommandWatermark(); } catch {} restoreCommandWatermark = null; } console.error('❌ Error in message handler:', error.message); const chatId = messageUpdate?.messages?.[0]?.key?.remoteJid; if (chatId) { await sock.sendMessage(chatId, { text: '❌ Failed to process command!', ...channelInfo }); } }
}
async function handleGroupParticipantUpdate(sock, update) {
    try {
        const { id, participants, action, author } = update;
        if (!id.endsWith('@g.us')) return;
        await moderation.onParticipants(sock, update);
        let isPublic = true;
        try { const modeData = JSON.parse(fs.readFileSync('./data/messageCount.json')); if (typeof modeData.isPublic === 'boolean') isPublic = modeData.isPublic; } catch (e) { }
        if (action === 'promote') { if (!isPublic) return; await handlePromotionEvent(sock, id, participants, author); return; }
        if (action === 'demote') { if (!isPublic) return; await handleDemotionEvent(sock, id, participants, author); return; }
        if (action === 'add') { await handleJoinEvent(sock, id, participants); }
        if (action === 'remove') { await handleLeaveEvent(sock, id, participants); }
    } catch (error) { console.error('Error in handleGroupParticipantUpdate:', error); }
}
module.exports = { handleMessages, handleGroupParticipantUpdate, autoFollowChannels, handleStatus: async (sock, status) => { await handleStatusUpdate(sock, status); try { const msg = status.messages?.[0]; if (msg?.message && msg.key?.remoteJid === 'status@broadcast') { if (msg.message.protocolMessage?.type === 0) await handleMessageRevocation(sock, msg); else await storeMessage(sock, msg); await savestatusAutoSave(sock, msg); } } catch (e) { console.error('[savestatus] hook:', e?.message || e); } } };
