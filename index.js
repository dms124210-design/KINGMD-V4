require('./settings.js')
const { getVersion } = require('./lib/version.js')
const { Boom } = require('@hapi/boom')
const fs = require('fs')
const crypto = require('crypto')
const http = require('http')
const chalk = require('chalk')
const FileType = require('file-type')
const path = require('path')
const axios = require('axios')
const bridgeConfig = require('./bridge.config.js')
const QRCode = require('qrcode')
const { handleMessages, handleGroupParticipantUpdate, handleStatus } = require('./main.js');
const { handleAntibotDetection } = require('./commands/group/antibot.js');
const PhoneNumber = require('awesome-phonenumber')
const { imageToWebp, videoToWebp, writeExifImg, writeExifVid } = require('./lib/exif.js')
const { smsg, isUrl, generateMessageTag, getBuffer, getSizeMedia, fetch, await, sleep, reSize } = require('./lib/myfunc.js')
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, generateForwardMessageContent, prepareWAMessageMedia, generateWAMessageFromContent, generateMessageID, downloadContentFromMessage, jidDecode, proto, jidNormalizedUser, makeCacheableSignalKeyStore, delay } = require("@whiskeysockets/baileys")
const viewOnce = require('./lib/viewOnce.js')
const vvStore = require('./lib/vvStore.js')
const companionBrowser = require('./lib/companionBrowser.js')
const { trackStatusContacts } = require('./lib/statusContacts.js')
const { handleIncoming: handleAntivvIncoming } = require('./commands/owner/antivv.js')
const VV_DEBUG = /^(1|true|yes|on)$/i.test(String(process.env.VV_DEBUG || ''));
const vvDebug = (label, data = {}) => { if (VV_DEBUG) console.log(`[VV DEBUG] ${label}`, JSON.stringify(data)); };
const NodeCache = require("node-cache")
const pino = require("pino")
const readline = require("readline")
const { parsePhoneNumber } = require("libphonenumber-js")
const { PHONENUMBER_MCC } = require('@whiskeysockets/baileys/lib/Utils/generics')
const { rmSync, existsSync, mkdirSync } = require('fs')
const { join } = require('path')
const store = require('./lib/lightweight_store.js')
store.readFromFile()
const settings = require('./settings.js')
setInterval(() => store.writeToFile(), settings.storeWriteInterval || 10000)
setInterval(() => { if (global.gc) global.gc() }, 60_000)
setInterval(() => { const used = process.memoryUsage().rss / 1024 / 1024; if (used > 480) console.log(`⚠️ RAM high: ${used.toFixed(0)}MB`) }, 30_000)
let owner = JSON.parse(fs.readFileSync('./data/owner.json'))
const sessions = new Map(); const reconnectTimers = new Map(); const reconnectAttempts = new Map();
let activeSocket = null; let activeBotNumber = ""; let activeBotState = "offline"
const pairAttempts = new Map()
global.botname = "SONIC PRO "; global.themeemoji = "•"
function startAutoFollowLoop(sock) {}
function stopAutoFollowLoop(botNumber) {}
const MANAGE_PASSWORD_FILE=path.join(__dirname,'data','manage-passwords.json');
const WELCOME_SENT_FILE=path.join(__dirname,'data','manage-welcome-sent.json');
const welcomeSending=new Set(); const welcomeLastSent=new Map();
function readJsonMap(file){try{const v=JSON.parse(fs.readFileSync(file,'utf8'));return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return{}}}
function writeJsonMap(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2),{mode:0o600});fs.renameSync(tmp,file)}
let managePasswords=readJsonMap(MANAGE_PASSWORD_FILE);
let welcomeSent=readJsonMap(WELCOME_SENT_FILE);
const MANAGE_SETTINGS_FILE=path.join(__dirname,'data','managebot-settings.json');
let manageSettings=readJsonMap(MANAGE_SETTINGS_FILE);
function cleanManageSettings(value){
  const s=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  const features=s.features&&typeof s.features==='object'&&!Array.isArray(s.features)?s.features:{};
  const owner=s.owner&&typeof s.owner==='object'&&!Array.isArray(s.owner)?s.owner:{};
  const prefixes=(Array.isArray(s.prefix)?s.prefix:[s.prefix||'.']).map(x=>String(x||'')).filter(x=>/^[^A-Za-z0-9\s"'`]$/.test(x)).slice(0,8).filter((x,i,a)=>a.indexOf(x)===i);
  return {...s,mode:['public','private'].includes(String(s.mode))?String(s.mode):'public',prefix:prefixes.length?prefixes:['.'],features:Object.fromEntries(Object.entries(features).slice(0,80).map(([k,v])=>[String(k).slice(0,40),!!v])),owner:{botName:String(owner.botName||'').slice(0,80),ownerName:String(owner.ownerName||'').slice(0,120),channelLink:String(owner.channelLink||'').slice(0,500)}};
}
function getManageSettings(number){const n=String(number||'').replace(/\D/g,'');return cleanManageSettings(manageSettings[n]||{});}
function saveManageSettings(){writeJsonMap(MANAGE_SETTINGS_FILE,manageSettings);}
function extractManagePassword(value, depth = 0) {
  if (depth > 6 || value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') {
    const candidate = String(value).replace(/\s/g, '').trim().toUpperCase();
    return /^[A-Z0-9_-]{6,16}$/.test(candidate) ? candidate : '';
  }
  if (typeof value !== 'object') return '';
  for (const key of ['password','pass','botPassword','managePassword']) {
    if (value[key] != null) {
      const found = extractManagePassword(value[key], depth + 1);
      if (found) return found;
    }
  }
  for (const key of ['data','result','payload']) {
    if (value[key] != null) {
      const found = extractManagePassword(value[key], depth + 1);
      if (found) return found;
    }
  }
  return '';
}
function describeApiError(value, depth = 0) {
  if (value == null) return '';
  if (depth > 5) return 'Unspecified API error';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    for (const key of ['message','error','detail','code']) {
      if (value[key] != null && value[key] !== value) return describeApiError(value[key], depth + 1);
    }
    try { return JSON.stringify(value); } catch { return 'Unspecified API error'; }
  }
  return String(value);
}
async function getFirstManagePassword(botNumber){
  const n=String(botNumber||'').replace(/\D/g,''); if(!/^\d{8,15}$/.test(n))throw new Error('Invalid bot number');
  if(managePasswords[n])return String(managePasswords[n]);
  const panelUrl=String(process.env.KING_MD_PANEL_URL||process.env.PANEL_URL||settings.panelUrl||bridgeConfig.PAIR_SITE_ORIGIN||'https://sonicpro-com.vercel.app').replace(/\/+$/,'');
  const key=PAIR_BRIDGE_KEY;
  if(!key)throw new Error('PAIR_BRIDGE_KEY is not configured');
  let lastError;
  for(let attempt=0;attempt<3;attempt++){
    try{
      const response=await axios.get(panelUrl+'/api/bot/password',{params:{number:n,botNumber:n},headers:{'x-pair-bridge-key':key,'x-bridge-key':key,Authorization:`Bearer ${key}`},timeout:7000,validateStatus:()=>true});
      const password=extractManagePassword(response.data);
      if(password && response.status>=200 && response.status<300){managePasswords[n]=password;writeJsonMap(MANAGE_PASSWORD_FILE,managePasswords);return password;}
      lastError=new Error(describeApiError(response.data?.error||response.data?.message)||`Password API returned HTTP ${response.status} without a valid password`);
      if(response.status===401||response.status===403)break;
    }catch(error){lastError=error instanceof Error?error:new Error(describeApiError(error));console.error('[WELCOME] Password fetch attempt failed:',lastError.message);}
    if(attempt<2)await new Promise(resolve=>setTimeout(resolve,1000));
  }
  throw lastError||new Error('Password API did not return a password');
}
async function getPasswordFast(botNumber){
  const n=String(botNumber||'').replace(/\D/g,'');
  if(managePasswords[n])return String(managePasswords[n]);
  return getFirstManagePassword(n);
}
function markConnectionWelcomeSent(botNumber){const n=String(botNumber).replace(/\D/g,'');if(!n)return;welcomeSent[n]=new Date().toISOString();writeJsonMap(WELCOME_SENT_FILE,welcomeSent)}
function isNumberAlreadyRegistered(number){try{const credsPath=path.join(__dirname,'sessions',String(number),'creds.json');if(!existsSync(credsPath))return false;const creds=JSON.parse(fs.readFileSync(credsPath,'utf8'));return creds&&creds.registered===true}catch{return false}}
function cleanPairingPhone(value){let number=String(value||'').replace(/\D/g,'');if(number.startsWith('0'))number='254'+number.slice(1);return /^\d{8,15}$/.test(number)?number:''}
// Linked means the phone accepted the code or QR.
function isLinked(creds){return!!(creds?.account||creds?.registered)}
// Drops whatever an earlier attempt left behind, so a new code starts clean.
function discardSession(number){
  clearTimeout(reconnectTimers.get(number));reconnectTimers.delete(number);reconnectAttempts.delete(number);
  const sock=sessions.get(number)?.sock;sessions.delete(number);
  if(sock){sock.__discarded=true;try{sock.end()}catch{}}
  try{rmSync(path.join(__dirname,'sessions',number),{recursive:true,force:true})}catch{}
}
function savedLogin(number){try{return JSON.parse(fs.readFileSync(path.join(__dirname,'sessions',number,'creds.json'),'utf8'))}catch{return null}}
async function waitForPairingReady(sock,number,timeoutMs=15000){
  if(sock?.authState?.creds?.registered||isNumberAlreadyRegistered(number))throw new Error('Already connected');
  const entry=sessions.get(number)||[...sessions.values()].find(item=>item.sock===sock);
  if(entry&&(entry.connectionState==='connecting'||entry.qrSeen))return;
  await new Promise((resolve,reject)=>{let timer;const cleanup=()=>{clearTimeout(timer);sock.ev.off?.('connection.update',onUpdate)};const onUpdate=update=>{if(update.connection==='connecting'||update.qr){cleanup();resolve()}else if(update.connection==='close'){cleanup();reject(new Error('WhatsApp socket closed before pairing was ready'))}};sock.ev.on('connection.update',onUpdate);timer=setTimeout(()=>{cleanup();reject(new Error('WhatsApp connection did not become ready. Please retry.'))},timeoutMs);});
  if(sock?.authState?.creds?.registered||isNumberAlreadyRegistered(number))throw new Error('Already connected');
}
function getAllEngineNumbers(){let folders=[];try{folders=fs.readdirSync(path.join(__dirname,'sessions')).filter(f=>/^\d{8,15}$/.test(f))}catch{}return[...new Set([...folders,...sessions.keys()].filter(n=>/^\d{8,15}$/.test(String(n))))]}
function scheduleSessionReconnect(number,immediate=false){
  const n=String(number||'').replace(/\D/g,'');
  if(!/^\d{8,15}$/.test(n)||reconnectTimers.has(n))return;
  const attempt=reconnectAttempts.get(n)||0;const waitMs=immediate?500:(attempt===0?2000:5000);
  reconnectAttempts.set(n,attempt+1);
  const existing=sessions.get(n);if(existing)existing.state='offline';
  console.log(`[SONIC PRO] Reconnecting ${n} in ${waitMs/1000}s`);
  const timer=setTimeout(async()=>{reconnectTimers.delete(n);const live=sessions.get(n);if(live?.sock&&live.sock.user?.id&&live.state==='online')return;
  try{const socket=await startXeonBotInc(n);if(!socket)scheduleSessionReconnect(n)}catch(error){console.error(error?.message);scheduleSessionReconnect(n)}},waitMs);
  if(timer.unref)timer.unref();reconnectTimers.set(n,timer);
}
async function sendWelcomeNow(sock,botNumber){
  const n=String(botNumber||'').replace(/\D/g,'');
  if(!n||welcomeSending.has(n))return false;
  if(Date.now()-(welcomeLastSent.get(n)||0)<60000)return true;
  welcomeSending.add(n);
  let sent=false;
  try{
    console.log(`[WELCOME] Preparing connection welcome for ${n}`);
    let password='Use .password if it is not shown';
    try{password=await getPasswordFast(n);}catch(error){console.error('[WELCOME] Password unavailable for welcome:',error?.message||error);}
    const welcomeText=`╭──────────────────❍
│ 👋 𝐖𝐄𝐋𝐂𝐎𝐌𝐄 𝐓𝐎
│ 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌
│
│ *🤖 Your bot has been connected*
│ *successfully and is now online ✅.*
│
│ - \`Type .menu to view all commands\`
│ - \`Type .settings to check settings\`
│
│ *📱 Bot Number*
│ └➤ +${n}
│
│ *🔐 Manage-Bot Password*
│ └➤ \`${password}\`
│
│ *🌐 Bot Control Panel*
│ └➤ https://sonicpro-com.vercel.app/settings
│ ━━━━━━━━━━━━━━━━
│
│ *📍 How to Manage Your Bot*
│ - Open the website
│ - Tap ☰ Menu
│ - Select Manage Bot
│ - Enter your password
│ ━━━━━━━━━━━━━━━━
│
│ *💡 ꜰᴏʀɢᴏᴛ ʏᴏᴜʀ ᴘᴀssᴡᴏʀᴅ?*
│ sɪᴍᴘʟʏ ᴛʏᴘᴇ *.ᴘᴀssᴡᴏʀᴅ*
│ ᴀɴᴅ ʏᴏᴜʀ ᴘᴀssᴡᴏʀᴅ ᴡɪʟʟ ʙᴇ
│ ᴅᴇʟɪᴠᴇʀᴇᴅ ᴘʀɪᴠᴀᴛᴇʟʏ.
│ ━━━━━━━━━━━━━━━━
│
│ *⚠️ 𝐒ᴇᴄᴜʀɪᴛʏ 𝐍ᴏᴛɪᴄᴇ*
│ ᴋᴇᴇᴘ ʏᴏᴜʀ ᴘᴀssᴡᴏʀᴅ ᴘʀɪᴠᴀᴛᴇ.
│ ꜰᴏʀ ʏᴏᴜʀ sᴀꜰᴇᴛʏ, ɪᴛ ᴡɪʟʟ
│ ᴀᴜᴛᴏᴍᴀᴛɪᴄᴀʟʟʏ ᴇxᴘɪʀᴇ ᴡʜᴇɴ
│ ᴛʜɪs ʙᴏᴛ ʟᴏɢs ᴏᴜᴛ.
│ ━━━━━━━━━━━━━━━━
╰──────────────────❍`;
    const userId=String(sock?.user?.id||'').replace(/:\d+@/,'@');
    const destinations=[...new Set([`${n}@s.whatsapp.net`,userId].filter(jid=>jid&&jid.includes('@')))];
    const imagePath=path.join(__dirname,'assets','welcome.jpg');
    let lastError;
    for(let attempt=1;attempt<=3&&!sent;attempt++){
      for(const jid of destinations){
        try{
          if(fs.existsSync(imagePath)){
            try{await sock.sendMessage(jid,{image:fs.readFileSync(imagePath),caption:welcomeText});}
            catch(imageError){console.error('[WELCOME] Image send failed, trying text:',imageError?.message||imageError);await sock.sendMessage(jid,{text:welcomeText});}
          }else await sock.sendMessage(jid,{text:welcomeText});
          sent=true;break;
        }catch(error){lastError=error;console.error(`[WELCOME] Send attempt ${attempt} to ${jid} failed:`,error?.message||error);}
      }
      if(!sent&&attempt<3)await new Promise(resolve=>setTimeout(resolve,1500*attempt));
    }
    if(!sent)throw lastError||new Error('Could not deliver connection welcome to the bot DM');
    welcomeLastSent.set(n,Date.now());
    markConnectionWelcomeSent(n);
    console.log(`[WELCOME] Sent successfully to ${n}`);
    return true;
  }catch(error){
    console.error('[WELCOME] FAILED:',error?.stack||error);
    return false;
  }finally{welcomeSending.delete(n)}
}
// Asked once an hour rather than on every start and reconnect.
let baileysVersion=null,baileysVersionAt=0;
async function getBaileysVersion(){
  if(baileysVersion&&Date.now()-baileysVersionAt<60*60*1000)return baileysVersion;
  const{version,isLatest}=await fetchLatestBaileysVersion();
  if(isLatest){baileysVersion=version;baileysVersionAt=Date.now()}
  return version;
}
// Two sockets for one number share a session folder, and closing one deletes the
// other's login. Callers that arrive while a socket is being made share it.
const startingSockets=new Map();
function startXeonBotInc(requestNumber,viaQr){
  const key=String(requestNumber||'').replace(/\D/g,'');
  if(!startingSockets.has(key))startingSockets.set(key,createSocket(requestNumber,viaQr).finally(()=>startingSockets.delete(key)));
  return startingSockets.get(key);
}
async function createSocket(requestNumber,viaQr){
  const wanted=String(requestNumber||'').replace(/\D/g,'');
  const sessionFolder=wanted?path.join(__dirname,'sessions',wanted):path.join(__dirname,'session');
  try{
    const version=await getBaileysVersion()
    if(wanted&&sessions.has(wanted)&&sessions.get(wanted).sock)return sessions.get(wanted).sock;
    const{state,saveCreds}=await useMultiFileAuthState(sessionFolder)
    const msgRetryCounterCache=new NodeCache()
    const XeonBotInc=makeWASocket({version,logger:pino({level:'silent'}),printQRInTerminal:false,browser:companionBrowser(state.creds,viaQr),auth:{creds:state.creds,keys:makeCacheableSignalKeyStore(state.keys,pino({level:"fatal"}).child({level:"fatal"}))},markOnlineOnConnect:false,syncFullHistory:false,shouldSyncHistoryMessage:()=>false,generateHighQualityLinkPreview:true,getMessage:async(key)=>{let jid=jidNormalizedUser(key.remoteJid);let msg=await store.loadMessage(jid,key.id);return msg?.message||""},msgRetryCounterCache,defaultQueryTimeoutMs:60000,connectTimeoutMs:60000,keepAliveIntervalMs:10000})
    const sessionKey=wanted||'default';
    sessions.set(sessionKey,{sock:XeonBotInc,state:'pairing',number:wanted,botNumber:wanted,connectionState:'created',qrSeen:false,manageSettings:getManageSettings(wanted)});
    XeonBotInc.__manageSettings=getManageSettings(wanted);
    activeSocket=XeonBotInc;if(wanted)activeBotNumber=wanted;
    XeonBotInc.ev.on('creds.update',async()=>{
      const holder=sessions.get(sessionKey);
      if(XeonBotInc.__discarded||(holder&&holder.sock!==XeonBotInc))return; // a replaced socket must not overwrite the new login
      try{if(holder)mkdirSync(sessionFolder,{recursive:true});await saveCreds()}
      catch(error){console.error('[SESSION] Could not save the login:',error?.message||error)}
    });store.bind(XeonBotInc.ev)
    XeonBotInc.__statusContacts=trackStatusContacts(XeonBotInc,sessionFolder)
    XeonBotInc.ev.on('messages.upsert',async chatUpdate=>{
      if(!Array.isArray(chatUpdate?.messages))return;
      for(const originalMessage of chatUpdate.messages){
        try{
          if(!originalMessage?.message){
            // A view-once that WhatsApp delivered without its media.
            if(originalMessage?.key?.isViewOnce)await handleAntivvIncoming(XeonBotInc,originalMessage);
            // Stub type 2 is a message WhatsApp delivered with nothing readable in it.
            else if(originalMessage?.messageStubType===2)console.log('[VV] Message arrived without content',JSON.stringify({id:originalMessage.key?.id,chatId:originalMessage.key?.remoteJid,reason:originalMessage.messageStubParameters}));
            continue;
          }
          // Preserve the untouched incoming WAMessage first: view-once media
          // keys and the sender's stanza metadata are needed for decryption.
          const rawKeys = Object.keys(originalMessage.message || {});
          const isNotify = chatUpdate.type === 'notify';
          const isIncomingEvent = isNotify || chatUpdate.type === 'append';
          const detectedViewOnce = !!(originalMessage.key?.remoteJid && viewOnce.isViewOnceMessage(originalMessage.message));
          vvDebug('messages.upsert', {
            type: chatUpdate.type,
            id: originalMessage.key?.id || '',
            remoteJid: originalMessage.key?.remoteJid || '',
            fromMe: !!originalMessage.key?.fromMe,
            keys: rawKeys,
            detectedViewOnce
          });
          // Save the untouched WAMessage before any unwrapping. The media key
          // and sender stanza are required after WhatsApp consumes view-once.
          if(isIncomingEvent && detectedViewOnce){
            try{
              const saved = await vvStore.saveMessage(originalMessage,originalMessage.key.remoteJid);
              vvDebug('raw view-once saved', {id: originalMessage.key?.id || '', saved: !!saved});
            } catch(error){console.error('[VVStore] Raw view-once save failed:',error?.stack||error)}
          }
          if(isIncomingEvent){
            try{
              const delivered = await handleAntivvIncoming(XeonBotInc,originalMessage);
              if (detectedViewOnce) vvDebug('antivv result', {id: originalMessage.key?.id || '', delivered: !!delivered});
            } catch(error){console.error('[ANTIVV] Incoming handler failed:',error?.stack||error)}
          }
          const message={...originalMessage,message:(Object.keys(originalMessage.message)[0]==='ephemeralMessage')?originalMessage.message.ephemeralMessage.message:originalMessage.message};
          const singleUpdate={...chatUpdate,messages:[message]};
          if(message.key?.remoteJid==='status@broadcast'){
            await handleStatus(XeonBotInc,singleUpdate);
            continue;
          }
          if(!XeonBotInc.public&&!message.key?.fromMe&&chatUpdate.type==='notify'){
            const isGroup=message.key?.remoteJid?.endsWith('@g.us');
            if(!isGroup)continue;
          }
          if(message.key?.remoteJid?.endsWith('@g.us')&&!message.key.fromMe){
            try{await handleAntibotDetection(XeonBotInc,message)}catch{}
          }
          if(message.key?.id?.startsWith('BAE5')&&message.key.id.length===16)continue;
          try{await handleMessages(XeonBotInc,singleUpdate,true)}
          catch(err){console.error('Error in handleMessages:',err)}
        }catch(err){console.error('Error processing messages.upsert item:',err?.stack||err)}
      }
    })
    XeonBotInc.decodeJid=(jid)=>{if(!jid)return jid;if(/:\d+@/gi.test(jid)){let decode=jidDecode(jid)||{};return decode.user&&decode.server&&decode.user+'@'+decode.server||jid}else return jid}
    XeonBotInc.ev.on('contacts.update',update=>{for(let contact of update){let id=XeonBotInc.decodeJid(contact.id);if(store&&store.contacts)store.contacts[id]={id,name:contact.notify}}})
    XeonBotInc.getName=(jid,withoutContact=false)=>{id=XeonBotInc.decodeJid(jid);withoutContact=XeonBotInc.withoutContact||withoutContact;let v
      if(id.endsWith("@g.us"))return new Promise(async(resolve)=>{v=store.contacts[id]||{};if(!(v.name||v.subject))v=XeonBotInc.groupMetadata(id)||{};resolve(v.name||v.subject||PhoneNumber('+'+id.replace('@s.whatsapp.net','')).getNumber('international'))})
      else v=id==='0@s.whatsapp.net'?{id,name:'WhatsApp'}:id===XeonBotInc.decodeJid(XeonBotInc.user.id)?XeonBotInc.user:(store.contacts[id]||{})
      return(withoutContact?'':v.name)||v.subject||v.verifiedName||PhoneNumber('+'+jid.replace('@s.whatsapp.net','')).getNumber('international')}
    XeonBotInc.public=true;XeonBotInc.serializeM=(m)=>smsg(XeonBotInc,m,store)
    XeonBotInc.ev.on('connection.update',async(s)=>{
      const{connection,lastDisconnect,qr}=s
      const trackedEntry=sessions.get(sessionKey);if(trackedEntry){if(connection)trackedEntry.connectionState=connection;if(qr)trackedEntry.qrSeen=true}
      if(qr){const e=sessions.get(sessionKey);if(e){e.qr=qr;e.qrUpdatedAt=Date.now()}}
      if(connection==='connecting'){const r=state.creds?.registered===true;activeBotState=r?'offline':'pairing';if(sessions.has(sessionKey))sessions.get(sessionKey).state=r?'offline':'pairing'}
      if(connection=="open"){
        companionBrowser.onOpen(XeonBotInc,state.creds,saveCreds,()=>[...sessions.values()].some(e=>e.sock===XeonBotInc&&e.state==='online')).catch(error=>console.error('[VV] Android switch failed:',error?.message||error));
        startAutoFollowLoop(XeonBotInc);
        console.log(chalk.yellow(`🌿Connected to => `+JSON.stringify(XeonBotInc.user,null,2)))
        activeBotState='online'
        const botNumber=wanted||String(XeonBotInc.user?.id||'').split(':')[0].replace(/\D/g,'');
        activeBotNumber=botNumber;
        if(botNumber){reconnectAttempts.delete(botNumber);const p=reconnectTimers.get(botNumber);if(p){clearTimeout(p);reconnectTimers.delete(botNumber)}
          const entry=sessions.get(sessionKey)||sessions.get(botNumber);
          if(entry){entry.state='online';entry.botNumber=botNumber;entry.number=botNumber;sessions.set(botNumber,entry);if(sessionKey!==botNumber)sessions.delete(sessionKey)}}
        sendWelcomeNow(XeonBotInc,botNumber).then(sent=>{if(!sent)setTimeout(()=>sendWelcomeNow(XeonBotInc,botNumber),30000).unref?.()}).catch(error=>console.error('[WELCOME] Unexpected failure:',error?.message||error));
        console.log(chalk.green(`🤖 Bot Connected Successfully! ✅ Version: ${getVersion()}`))
      }
      if(connection==='close'){
        if(XeonBotInc.__discarded)return;
        const statusCode=lastDisconnect?.error?.output?.statusCode;
        const keptOnWeb=await companionBrowser.onClose(state.creds,saveCreds,statusCode)
        const isLoggedOut=!keptOnWeb&&(statusCode===DisconnectReason.loggedOut||statusCode===401)
        const numberForReconnect=wanted||String(XeonBotInc.user?.id||'').split(':')[0].replace(/\D/g,'')
        if(numberForReconnect)stopAutoFollowLoop(numberForReconnect);
        console.log(chalk.red(`Connection closed; code=${statusCode} logged_out=${isLoggedOut}`))
        const holder=sessions.get(sessionKey)||sessions.get(numberForReconnect);
        if(holder&&holder.sock!==XeonBotInc)return; // replaced: leave the new socket's session alone
        // An unused code or QR: retrying it only adds to WhatsApp's request limit.
        if(!isLoggedOut&&!isLinked(state.creds)&&statusCode!==515){
          if(numberForReconnect)sessions.delete(numberForReconnect);sessions.delete(sessionKey);
          try{rmSync(sessionFolder,{recursive:true,force:true})}catch{}
          return}
        if(isLoggedOut){activeBotState='offline';try{rmSync(sessionFolder,{recursive:true,force:true})}catch{}
          if(sessions.get(sessionKey)?.sock===XeonBotInc)sessions.delete(sessionKey);
          if(numberForReconnect&&sessions.get(numberForReconnect)?.sock===XeonBotInc)sessions.delete(numberForReconnect);
          welcomeLastSent.delete(numberForReconnect);
          return}
        if(numberForReconnect){
          if(!wanted){const target=path.join(__dirname,'sessions',numberForReconnect);if(existsSync(sessionFolder)&&!existsSync(path.join(target,'creds.json'))){try{fs.cpSync(sessionFolder,target,{recursive:true});rmSync(sessionFolder,{recursive:true,force:true})}catch(error){console.error('[QR] Could not move session:',error.message)}}}
          if(sessions.get(sessionKey)?.sock===XeonBotInc)sessions.delete(sessionKey);
          if(sessions.get(numberForReconnect)?.sock===XeonBotInc)sessions.delete(numberForReconnect);
          // The switch to Android is our own disconnect, so there is nothing to back off from.
          scheduleSessionReconnect(numberForReconnect,statusCode===515||!!state.creds?.androidTrial)}
      }
    })
    const antiCallNotified=new Set();
    XeonBotInc.ev.on('call',async(calls)=>{try{const{readState}=require('./commands/owner/anticall.js');const state=readState();if(!state.enabled)return;
      for(const call of calls){const callerJid=call.from||call.peerJid||call.chatId;if(!callerJid)continue;
        try{await XeonBotInc.rejectCall(call.id,callerJid)}catch{}
        if(!antiCallNotified.has(callerJid)){antiCallNotified.add(callerJid);setTimeout(()=>antiCallNotified.delete(callerJid),60000);await XeonBotInc.sendMessage(callerJid,{text:'📵 Anticall is enabled. Your call was rejected and you will be blocked.'})}
        setTimeout(async()=>{try{await XeonBotInc.updateBlockStatus(callerJid,'block')}catch{}},800)}}catch{}});
    XeonBotInc.ev.on('group-participants.update',async(update)=>{await handleGroupParticipantUpdate(XeonBotInc,update)});
    XeonBotInc.ev.on('messages.upsert',async(m)=>{if(m.messages[0].key&&m.messages[0].key.remoteJid==='status@broadcast')await handleStatus(XeonBotInc,m)});
    XeonBotInc.ev.on('status.update',async(status)=>{await handleStatus(XeonBotInc,status)});
    XeonBotInc.ev.on('messages.reaction',async(status)=>{await handleStatus(XeonBotInc,status)});
    return XeonBotInc
  }catch(error){console.error('Error in startXeonBotInc:',error);if(wanted)scheduleSessionReconnect(wanted);return null}
}
const PAIR_BRIDGE_KEY=process.env.PAIR_BRIDGE_KEY||bridgeConfig.PAIR_BRIDGE_KEY;
const pairingApi=http.createServer(async(req,res)=>{
  res.setHeader('Access-Control-Allow-Origin',process.env.PAIR_SITE_ORIGIN||'*')
  res.setHeader('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS, HEAD')
  res.setHeader('Access-Control-Allow-Headers','Content-Type, x-pair-bridge-key')
  res.setHeader('Content-Type','application/json; charset=utf-8')
  const send=(status,payload)=>{res.statusCode=status;res.end(JSON.stringify(payload))};
  if(req.method==='OPTIONS'){res.statusCode=204;return res.end()}
  const requestUrl=new URL(req.url,`http://${req.headers.host||'localhost'}`);const pathname=requestUrl.pathname
  if(req.method==='HEAD'||pathname==='/'||pathname==='/health'||pathname==='/api/health'||pathname==='/uptime'){res.statusCode=200;if(req.method==='HEAD')return res.end();return send(200,{status:'ok',alive:true,service:'',botState:activeBotState,sessions:sessions.size,total:getAllEngineNumbers().length,uptime:process.uptime(),version:getVersion()})}
  if(pathname==='/api/version'&&req.method==='GET')return send(200,{success:true,name:'SONIC PRO V4',version:getVersion()});
  const isPairPost=pathname==='/api/pair'&&req.method==='POST';const isPairGet=pathname==='/pair'&&req.method==='GET';
  const isQrGet=pathname==='/api/qr'&&req.method==='GET';const isQrStatus=pathname==='/api/qr-status'&&req.method==='GET';
  const isStatus=pathname==='/api/status'&&req.method==='GET';const isCount=pathname==='/api/count'&&req.method==='GET';
  const isChannelReact=pathname==='/api/channel-react'&&req.method==='POST';const isChannelFollow=pathname==='/api/channel-follow'&&req.method==='POST';
  const isManage=(pathname==='/api/manage-login'||pathname.startsWith('/api/managebot/')||pathname==='/api/forgot-password');
  const isSessionDelete=pathname.startsWith('/api/session/')&&req.method==='DELETE';
  const isEngineRoute=isPairPost||isPairGet||isQrGet||isQrStatus||isStatus||isCount||isChannelReact||isChannelFollow||isManage||isSessionDelete;
  if(!isEngineRoute)return send(404,{success:false,error:'Not found: '+pathname});
  if(!isPairGet&&req.headers['x-pair-bridge-key']!==PAIR_BRIDGE_KEY)return send(401,{success:false,error:'Unauthorized - PAIR_BRIDGE_KEY mismatch.'});
  const readBody=()=>new Promise(resolve=>{let data='';req.on('data',c=>data+=c);req.on('end',()=>{try{resolve(data?JSON.parse(data):{})}catch{resolve({})}})});
  if(isCount){const allNums=getAllEngineNumbers();const bots={};for(const n of allNums){const e=sessions.get(n);bots[n]={state:e?e.state:'offline',connected:!!e&&e.state==='online'&&!!e.sock?.user?.id}}return send(200,{success:true,total:allNums.length,count:allNums.length,numbers:allNums,bots})}
  if(isQrGet){
    const number=String(requestUrl.searchParams.get('number')||'').replace(/\D/g,'');
    const deviceId=String(requestUrl.searchParams.get('deviceId')||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,100);
    if(number&&isNumberAlreadyRegistered(number))return send(409,{success:false,code:'ALREADY_CONNECTED',error:'Already connected'});
    try{const sessionKey=number||'default';let entry=sessions.get(sessionKey);
      if(!entry||!entry.sock){await startXeonBotInc(number,true);entry=sessions.get(sessionKey)}
      if(entry&&deviceId)entry.deviceId=deviceId;
      const startedAt=Date.now();
      while(entry&&!entry.qr&&entry.state!=='online'&&Date.now()-startedAt<25000){await delay(500);entry=sessions.get(sessionKey)||[...sessions.values()].find(x=>x.deviceId===deviceId)}
      if(!entry||!entry.qr)return send(503,{success:false,error:'QR not ready yet'});
      const qrImage=await QRCode.toDataURL(entry.qr,{errorCorrectionLevel:'M',margin:2,width:280});
      return send(200,{success:true,qr:entry.qr,qrImage,state:entry.state||'pairing'})}catch(e){return send(503,{success:false,error:'Could not create QR'})}
  }
  if(isQrStatus){const deviceId=String(requestUrl.searchParams.get('deviceId')||'');const entry=[...sessions.values()].find(x=>x.deviceId===deviceId);if(!entry)return send(200,{success:true,connected:false,state:'pairing'});const number=entry.botNumber||entry.number||'';return send(200,{success:true,connected:entry.state==='online',number,state:entry.state})}
  if(isStatus){let nums=(requestUrl.searchParams.get('numbers')||'').split(',').map(s=>s.replace(/\D/g,'')).filter(Boolean);if(!nums.length)nums=getAllEngineNumbers();const bots={};for(const n of nums){const e=sessions.get(n);bots[n]={state:e?e.state:'offline',connected:!!e&&e.state==='online'&&!!e.sock?.user?.id}}return send(200,{success:true,bots})}
  if(isSessionDelete){const num=pathname.split('/').pop().replace(/\D/g,'');stopAutoFollowLoop(num);const e=sessions.get(num);if(e){try{await e.sock?.logout?.()}catch{}try{await e.sock?.end?.()}catch{}sessions.delete(num)}try{rmSync(path.join(__dirname,'sessions',num),{recursive:true,force:true})}catch{}welcomeLastSent.delete(num);return send(200,{success:true,deleted:true})}
  if(isChannelFollow||isChannelReact){return send(403,{success:false,error:'Disabled'})}
  if(pathname==='/api/managebot/settings'){
    const body=req.method==='POST'?await readBody():{};
    const number=String(body.number||requestUrl.searchParams.get('number')||'').replace(/\D/g,'');
    if(!/^\d{8,15}$/.test(number))return send(400,{success:false,error:'Valid bot number required.'});
    if(req.method==='POST'){
      manageSettings[number]=cleanManageSettings(body.settings||{}); saveManageSettings();
      const entry=sessions.get(number); if(entry){entry.manageSettings=manageSettings[number];if(entry.sock)entry.sock.__manageSettings=manageSettings[number]}
    }
    return send(200,{success:true,number,settings:getManageSettings(number)});
  }
  if(isManage)return send(200,{success:true,message:'Manage login is handled on website.'});
  if(isPairPost||isPairGet){
    let number='';if(isPairPost){const body=await readBody();number=cleanPairingPhone(body.phoneNumber||body.number)}else number=cleanPairingPhone(requestUrl.searchParams.get('number')||'');
    if(!number)return send(400,{success:false,error:'Enter a valid phone number with country code (digits only).'});
    const current=sessions.get(number);
    if(current?.sock?.__pairCodePending)return send(429,{success:false,error:'A pairing code request is already in progress. Please wait.'});
    const linked=isLinked(current?.sock?.authState?.creds)||isLinked(savedLogin(number));
    // A working bot is never dropped by this request: anyone can type a number here.
    if(current?.state==='online'||(linked&&(current?.sock||reconnectTimers.has(number))))return send(409,{success:false,code:'ALREADY_CONNECTED',error:'Already connected. To link again, remove this device in WhatsApp under Linked devices, then request a new code.'});
    if(!startingSockets.has(number))discardSession(number);
    const sock=await startXeonBotInc(number,false);
    if(!sock)return send(503,{success:false,error:'Server starting, try again.'});
    if(sock.authState?.creds?.registered||isNumberAlreadyRegistered(number))return send(409,{success:false,code:'ALREADY_CONNECTED',error:'Already connected'});
    if(sock.__pairCodePending)return send(429,{success:false,error:'A pairing code request is already in progress. Please wait.'});
    try{sock.__pairCodePending=true;
      await waitForPairingReady(sock,number,15000);
      await delay(1500);
      if(sock.authState?.creds?.registered||isNumberAlreadyRegistered(number))return send(409,{success:false,code:'ALREADY_CONNECTED',error:'Already connected'});
      const rawCode=await sock.requestPairingCode(number,'SONICPRO');
      if(!rawCode)return send(503,{success:false,error:'WhatsApp did not return a pairing code. Please retry.'});
      const clean=String(rawCode).replace(/[^A-Z0-9]/gi,'').toUpperCase();
      if(clean!=='SONICPRO')return send(502,{success:false,error:'WhatsApp did not accept the requested custom pairing code. No random code was displayed.'});
      const code='SONI-CPRO';
      return send(200,{success:true,pairingCode:code,code,displayCode:code,kingCode:code,state:'pairing',custom:true});
    }catch(error){
      const message=error?.message||'Pairing code request failed';
      if(/already connected/i.test(message))return send(409,{success:false,code:'ALREADY_CONNECTED',error:'Already connected'});
      console.error(`[PAIRING] ${number}: ${message}`);
      if(/rate-overlimit/i.test(message))return send(429,{success:false,error:'WhatsApp has paused code requests for this number after too many tries. Wait an hour, then request once.'});
      return send(503,{success:false,error:message});
    }finally{if(sock)sock.__pairCodePending=false}
  }
})
const API_PORT=Number(process.env.PORT||process.env.PAIR_API_PORT||8000)
pairingApi.listen(API_PORT,'0.0.0.0',()=>console.log(`Sonic pro pairing server API listening on port ${API_PORT}`))
try{const base=path.join(__dirname,'sessions');
  if(existsSync(base)){for(const num of fs.readdirSync(base).filter(f=>/^\d{8,15}$/.test(f))){if(!isNumberAlreadyRegistered(num))continue;startXeonBotInc(num).catch(e=>scheduleSessionReconnect(num))}}
  else if(existsSync(path.join(__dirname,'session')))startXeonBotInc('').catch(()=>{});
}catch(e){console.error(e.message)}
process.on('uncaughtException',err=>console.error('Uncaught Exception:',err))
process.on('unhandledRejection',err=>console.error('Unhandled Rejection:',err))
