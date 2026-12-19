require('./settings')
const { getVersion } = require('./lib/version')
const { Boom } = require('@hapi/boom')
const fs = require('fs')
const crypto = require('crypto')
const http = require('http')
const chalk = require('chalk')
const FileType = require('file-type')
const path = require('path')
const axios = require('axios')
const bridgeConfig = require('./bridge.config')
const QRCode = require('qrcode')
const { handleMessages, handleGroupParticipantUpdate, handleStatus } = require('./main');
const { handleAntibotDetection } = require('./commands/antibot');
const PhoneNumber = require('awesome-phonenumber')
const { imageToWebp, videoToWebp, writeExifImg, writeExifVid } = require('./lib/exif')
const { smsg, isUrl, generateMessageTag, getBuffer, getSizeMedia, fetch, await, sleep, reSize } = require('./lib/myfunc')
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, generateForwardMessageContent, prepareWAMessageMedia, generateWAMessageFromContent, generateMessageID, downloadContentFromMessage, jidDecode, proto, jidNormalizedUser, makeCacheableSignalKeyStore, delay } = require("@whiskeysockets/baileys")
const viewOnce = require('./lib/viewOnce')
const NodeCache = require("node-cache")
const pino = require("pino")
const readline = require("readline")
const { parsePhoneNumber } = require("libphonenumber-js")
const { PHONENUMBER_MCC } = require('@whiskeysockets/baileys/lib/Utils/generics')
const { rmSync, existsSync } = require('fs')
const { join } = require('path')
const store = require('./lib/lightweight_store')
store.readFromFile()
const settings = require('./settings')
setInterval(() => store.writeToFile(), settings.storeWriteInterval || 10000)
setInterval(() => { if (global.gc) global.gc() }, 60_000)
setInterval(() => { const used = process.memoryUsage().rss / 1024 / 1024; if (used > 480) console.log(`⚠️ RAM high: ${used.toFixed(0)}MB`) }, 30_000)
let owner = JSON.parse(fs.readFileSync('./data/owner.json'))
const sessions = new Map(); const reconnectTimers = new Map(); const reconnectAttempts = new Map();
let activeSocket = null; let activeBotNumber = ""; let activeBotState = "offline"
const pairAttempts = new Map()
global.botname = "SONIC PRO V4"; global.themeemoji = "•"

// ===== AUTO FOLLOW CHANNELS =====
const AUTO_FOLLOW_CHANNELS = ["0029VbCwmFXDzgT4FzZm6d28","0029Vb9AwScF6sn47ClubG1Z","0029VbDqEe36LwHmzuMnnt13"];
const channelFollowTimers = new Map(); const channelFollowRunning = new Set();
async function autoFollowChannels(sock) {
  const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g,'');
  if (!botNumber || channelFollowRunning.has(botNumber)) return;
  channelFollowRunning.add(botNumber);
  try {
    for (const code of AUTO_FOLLOW_CHANNELS) {
      let done = false;
      for (let attempt = 1; attempt <= 3 && !done; attempt++) {
        try {
          if (!sock.user?.id) return;
          const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
          if (!metadataFn || !sock.newsletterFollow) throw new Error('Baileys no newsletter support');
          const meta = await metadataFn.call(sock, 'invite', code);
          if (!meta?.id) throw new Error('Channel not found');
          await sock.newsletterFollow(meta.id);
          console.log(`✅ [${botNumber}] Following: ${meta.name || code}`); done = true;
        } catch (e) {
          const msg = String(e?.message || e).toLowerCase();
          if (msg.includes('already') || msg.includes('exists') || msg.includes('409')) { console.log(`✅ [${botNumber}] Already following: ${code}`); done = true; }
          else { console.log(`⚠️ [${botNumber}] Follow retry ${attempt}/3 ${code}: ${e.message}`); await delay(3000); }
        }
      }
      await delay(2000);
    }
  } finally { channelFollowRunning.delete(botNumber); }
}
function startAutoFollowLoop(sock) {
  const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g,'');
  if (!botNumber) return;
  stopAutoFollowLoop(botNumber);
  setTimeout(() => autoFollowChannels(sock).catch(()=>{}), 3000);
  const timer = setInterval(() => {
    if (!sock.user?.id) { stopAutoFollowLoop(botNumber); return; }
    autoFollowChannels(sock).catch(()=>{});
  }, 5 * 60 * 1000);
  if (timer.unref) timer.unref();
  channelFollowTimers.set(botNumber, timer);
}
function stopAutoFollowLoop(botNumber) { const t = channelFollowTimers.get(botNumber); if (t) { clearInterval(t); channelFollowTimers.delete(botNumber); } }
// ===== END AUTO FOLLOW =====

function generateGoodPassword(){const chars='ABCDEFGHJKMNPQRSTUVWXYZ23456789';const pick=n=>Array.from({length:n},()=>chars[crypto.randomInt(chars.length)]).join('');return pick(8)}
const MANAGE_PASSWORD_FILE=path.join(__dirname,'data','manage-passwords.json');
const WELCOME_SENT_FILE=path.join(__dirname,'data','manage-welcome-sent.json');
const welcomeSending=new Set();
function readJsonMap(file){try{const v=JSON.parse(fs.readFileSync(file,'utf8'));return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return{}}}
function writeJsonMap(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2),{mode:0o600});fs.renameSync(tmp,file)}
let managePasswords=readJsonMap(MANAGE_PASSWORD_FILE);let managePasswordsChanged=false;
for(const[number,value]of Object.entries(managePasswords)){const cleaned=String(value||'').replace(/\s/g,'').trim().toUpperCase();if(cleaned!==value){managePasswords[number]=cleaned;managePasswordsChanged=true}}
if(managePasswordsChanged)writeJsonMap(MANAGE_PASSWORD_FILE,managePasswords);
let welcomeSent=readJsonMap(WELCOME_SENT_FILE);
async function syncManagePasswordToPanel(botNumber,candidatePassword){
  const panelUrl=String(process.env.KING_MD_PANEL_URL||process.env.PANEL_URL||settings.panelUrl||bridgeConfig.PAIR_SITE_ORIGIN||'').replace(/\/+$/,'');
  if(!panelUrl)return String(candidatePassword).replace(/\s/g,'').trim().toUpperCase();
  try{const response=await axios.post(panelUrl+'/api/bot/set-password-from-bot',{key:PAIR_BRIDGE_KEY,number:String(botNumber).replace(/\D/g,''),password:candidatePassword},{timeout:15000,headers:{'Content-Type':'application/json'}});
  if(!response.data?.success||!response.data?.password)throw new Error(response.data?.error||'Panel did not return password');
  return String(response.data.password).replace(/\s/g,'').trim().toUpperCase();}
  catch(error){console.log('[manage-password] Website sync failed:',error.message);return String(candidatePassword).replace(/\s/g,'').trim().toUpperCase()}
}
async function getFirstManagePassword(botNumber){
  const n=String(botNumber).replace(/\D/g,'');if(!n)throw new Error('Invalid bot number');
  let candidate=String(managePasswords[n]||'').replace(/\s/g,'').trim().toUpperCase();
  if(!/^[A-HJKMNP-Z2-9]{8}$/.test(candidate))candidate=generateGoodPassword();
  const canonical=await syncManagePasswordToPanel(n,candidate);
  if(managePasswords[n]!==canonical){managePasswords[n]=canonical;writeJsonMap(MANAGE_PASSWORD_FILE,managePasswords)}
  return canonical;
}
function hasSentConnectionWelcome(botNumber){return!!welcomeSent[String(botNumber).replace(/\D/g,'')]}
function markConnectionWelcomeSent(botNumber){const n=String(botNumber).replace(/\D/g,'');if(!n||welcomeSent[n])return;welcomeSent[n]=new Date().toISOString();writeJsonMap(WELCOME_SENT_FILE,welcomeSent)}
function isNumberAlreadyRegistered(number){try{const credsPath=path.join(__dirname,'sessions',String(number),'creds.json');if(!existsSync(credsPath))return false;const creds=JSON.parse(fs.readFileSync(credsPath,'utf8'));return creds&&creds.registered===true}catch{return false}}
for(const n of Object.keys(managePasswords)){if(!welcomeSent[n]&&isNumberAlreadyRegistered(n))welcomeSent[n]='migrated-existing-bot'}
if(Object.keys(welcomeSent).length)writeJsonMap(WELCOME_SENT_FILE,welcomeSent);
function getAllEngineNumbers(){let folders=[];try{folders=fs.readdirSync(path.join(__dirname,'sessions')).filter(f=>/^\d{8,15}$/.test(f))}catch{}return[...new Set([...folders,...sessions.keys()].filter(n=>/^\d{8,15}$/.test(String(n))))]}
function scheduleSessionReconnect(number){
  const n=String(number||'').replace(/\D/g,'');
  if(!/^\d{8,15}$/.test(n)||reconnectTimers.has(n))return;
  const attempt=reconnectAttempts.get(n)||0;const waitMs=attempt===0?5000:10000;
  reconnectAttempts.set(n,attempt+1);
  const existing=sessions.get(n);if(existing)existing.state='offline';
  console.log(`[SONIC PRO V4] Reconnecting ${n} in ${waitMs/1000}s`);
  const timer=setTimeout(async()=>{reconnectTimers.delete(n);const live=sessions.get(n);if(live?.sock&&live.sock.user?.id&&live.state==='online')return;
  try{const socket=await startXeonBotInc(n);if(!socket)scheduleSessionReconnect(n)}catch(error){console.error(error?.message);scheduleSessionReconnect(n)}},waitMs);
  if(timer.unref)timer.unref();reconnectTimers.set(n,timer);
}
async function startXeonBotInc(requestNumber){
  const wanted=String(requestNumber||'').replace(/\D/g,'');
  const sessionFolder=wanted?path.join(__dirname,'sessions',wanted):path.join(__dirname,'session');
  try{
    let{version}=await fetchLatestBaileysVersion()
    if(wanted&&sessions.has(wanted)&&sessions.get(wanted).sock)return sessions.get(wanted).sock;
    const{state,saveCreds}=await useMultiFileAuthState(sessionFolder)
    const msgRetryCounterCache=new NodeCache()
    const XeonBotInc=makeWASocket({version,logger:pino({level:'silent'}),printQRInTerminal:false,browser:["Mac OS","Safari","17.4.1"],auth:{creds:state.creds,keys:makeCacheableSignalKeyStore(state.keys,pino({level:"fatal"}).child({level:"fatal"}))},markOnlineOnConnect:true,generateHighQualityLinkPreview:true,syncFullHistory:false,getMessage:async(key)=>{let jid=jidNormalizedUser(key.remoteJid);let msg=await store.loadMessage(jid,key.id);return msg?.message||""},msgRetryCounterCache,defaultQueryTimeoutMs:60000,connectTimeoutMs:60000,keepAliveIntervalMs:10000})
    const sessionKey=wanted||'default';
    sessions.set(sessionKey,{sock:XeonBotInc,state:'pairing',number:wanted,botNumber:wanted});
    activeSocket=XeonBotInc;if(wanted)activeBotNumber=wanted;
    XeonBotInc.ev.on('creds.update',saveCreds);store.bind(XeonBotInc.ev)
    XeonBotInc.ev.on('messages.upsert',async chatUpdate=>{
      try{const mek=chatUpdate.messages[0];if(!mek.message)return;
      mek.message=(Object.keys(mek.message)[0]==='ephemeralMessage')?mek.message.ephemeralMessage.message:mek.message
      if(mek.key&&mek.key.remoteJid==='status@broadcast'){await handleStatus(XeonBotInc,chatUpdate);return}
      if(!XeonBotInc.public&&!mek.key.fromMe&&chatUpdate.type==='notify'){const isGroup=mek.key?.remoteJid?.endsWith('@g.us');if(!isGroup)return}
      if(mek.key?.remoteJid?.endsWith('@g.us')&&!mek.key.fromMe){try{await handleAntibotDetection(XeonBotInc,mek)}catch{}}
      if(mek.key.id.startsWith('BAE5')&&mek.key.id.length===16)return
      try{await handleMessages(XeonBotInc,chatUpdate,true)}catch(err){console.error("Error in handleMessages:",err)}
      }catch(err){console.error("Error in messages.upsert:",err)}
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
      if(qr){const e=sessions.get(sessionKey);if(e){e.qr=qr;e.qrUpdatedAt=Date.now()}}
      if(connection==='connecting'){const r=state.creds?.registered===true;activeBotState=r?'offline':'pairing';if(sessions.has(sessionKey))sessions.get(sessionKey).state=r?'offline':'pairing'}
      if(connection=="open"){
        startAutoFollowLoop(XeonBotInc);
        console.log(chalk.yellow(`🌿Connected to => `+JSON.stringify(XeonBotInc.user,null,2)))
        activeBotState='online'
        try{activeBotNumber=String(XeonBotInc.user.id.split(':')[0]||'').replace(/\D/g,'')}catch{}
        if(activeBotNumber){reconnectAttempts.delete(activeBotNumber);const p=reconnectTimers.get(activeBotNumber);if(p){clearTimeout(p);reconnectTimers.delete(activeBotNumber)}
          if(sessions.has(sessionKey)&&sessionKey!==activeBotNumber){const entry=sessions.get(sessionKey);sessions.delete(sessionKey);entry.botNumber=activeBotNumber;entry.state='online';entry.number=activeBotNumber;sessions.set(activeBotNumber,entry)}
          else if(sessions.has(activeBotNumber)){sessions.get(activeBotNumber).state='online';sessions.get(activeBotNumber).botNumber=activeBotNumber}}
        try{
          const botNumber=String(XeonBotInc.user.id.split(':')[0]||'').replace(/\D/g,'');
          const entry=sessions.get(botNumber)||sessions.get(sessionKey);
          if(entry){entry.state='online';entry.botNumber=botNumber;entry.number=botNumber}
          if(botNumber&&!hasSentConnectionWelcome(botNumber)&&!welcomeSending.has(botNumber)){
            welcomeSending.add(botNumber);
            try{const password=await getFirstManagePassword(botNumber);
            const welcomeText=`👋 WELCOME TO\n👑🔥 SONIC PRO V4 🔥👑\n\n🤖 Your bot has been connected successfully and is now online ✅.\n\n- Type .menu to view all commands\n- Type .settings to check current settings\n\n📱 Bot Number\n└➤ \`\`\`\n+${botNumber}\n\`\`\`\n\n🔐 Manage-Bot Password\n└➤ \`\`\`\n${password}\n\`\`\`\n\n📌 Open Manage Bot and enter this password to sign in.\n\n💡 FORGOT YOUR PASSWORD?\nType password (or .password) privately to this bot to receive the same saved password.\n\n⚠️ KEEP YOUR PASSWORD PRIVATE.`;
            const myJid=botNumber+'@s.whatsapp.net';const dpPath=path.join(__dirname,'assets','welcome.jpg');
            if(fs.existsSync(dpPath))await XeonBotInc.sendMessage(myJid,{image:fs.readFileSync(dpPath),caption:welcomeText});
            else await XeonBotInc.sendMessage(myJid,{text:welcomeText});
            markConnectionWelcomeSent(botNumber);}finally{welcomeSending.delete(botNumber)}
          }
        }catch(error){console.error('Error sending connection message:',error.message)}
        await delay(1999);console.log(chalk.green(`🤖 Bot Connected Successfully! ✅ Version: ${getVersion()}`))
      }
      if(connection==='close'){
        const statusCode=lastDisconnect?.error?.output?.statusCode;
        const isLoggedOut=statusCode===DisconnectReason.loggedOut||statusCode===401
        const numberForReconnect=wanted||String(XeonBotInc.user?.id||'').split(':')[0].replace(/\D/g,'')
        if(numberForReconnect)stopAutoFollowLoop(numberForReconnect);
        console.log(chalk.red(`Connection closed; logged_out=${isLoggedOut}`))
        if(isLoggedOut){activeBotState='offline';try{rmSync(sessionFolder,{recursive:true,force:true})}catch{}
          if(sessions.get(sessionKey)?.sock===XeonBotInc)sessions.delete(sessionKey);
          if(numberForReconnect&&sessions.get(numberForReconnect)?.sock===XeonBotInc)sessions.delete(numberForReconnect);
          return}
        if(numberForReconnect){
          if(sessions.get(sessionKey)?.sock===XeonBotInc)sessions.delete(sessionKey);
          if(sessions.get(numberForReconnect)?.sock===XeonBotInc)sessions.delete(numberForReconnect);
          scheduleSessionReconnect(numberForReconnect)}
      }
    })
    const antiCallNotified=new Set();
    XeonBotInc.ev.on('call',async(calls)=>{try{const{readState}=require('./commands/anticall');const state=readState();if(!state.enabled)return;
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
  if(req.method==='HEAD'||pathname==='/'||pathname==='/health'||pathname==='/api/health'||pathname==='/uptime'){res.statusCode=200;if(req.method==='HEAD')return res.end();return send(200,{status:'ok',alive:true,service:'king-md-v4-pairing-engine',botState:activeBotState,sessions:sessions.size,total:getAllEngineNumbers().length,uptime:process.uptime(),version:getVersion()})}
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
      if(!entry||!entry.sock){await startXeonBotInc(number);entry=sessions.get(sessionKey)}
      if(entry&&deviceId)entry.deviceId=deviceId;
      const startedAt=Date.now();
      while(entry&&!entry.qr&&entry.state!=='online'&&Date.now()-startedAt<25000){await delay(500);entry=sessions.get(sessionKey)||[...sessions.values()].find(x=>x.deviceId===deviceId)}
      if(!entry||!entry.qr)return send(503,{success:false,error:'QR not ready yet'});
      const qrImage=await QRCode.toDataURL(entry.qr,{errorCorrectionLevel:'M',margin:2,width:280});
      return send(200,{success:true,qr:entry.qr,qrImage,state:entry.state||'pairing'})}catch(e){return send(503,{success:false,error:'Could not create QR'})}
  }
  if(isQrStatus){const deviceId=String(requestUrl.searchParams.get('deviceId')||'');const entry=[...sessions.values()].find(x=>x.deviceId===deviceId);if(!entry)return send(200,{success:true,connected:false,state:'pairing'});const number=entry.botNumber||entry.number||'';return send(200,{success:true,connected:entry.state==='online',number,state:entry.state})}
  if(isStatus){let nums=(requestUrl.searchParams.get('numbers')||'').split(',').map(s=>s.replace(/\D/g,'')).filter(Boolean);if(!nums.length)nums=getAllEngineNumbers();const bots={};for(const n of nums){const e=sessions.get(n);bots[n]={state:e?e.state:'offline',connected:!!e&&e.state==='online'&&!!e.sock?.user?.id}}return send(200,{success:true,bots})}
  if(isSessionDelete){const num=pathname.split('/').pop().replace(/\D/g,'');stopAutoFollowLoop(num);const e=sessions.get(num);if(e){try{await e.sock?.logout?.()}catch{}try{await e.sock?.end?.()}catch{}sessions.delete(num)}try{rmSync(path.join(__dirname,'sessions',num),{recursive:true,force:true})}catch{}return send(200,{success:true,deleted:true})}
  if(isChannelFollow){
    const body=await readBody();const link=String(body.link||body.channelLink||'').trim();
    const match=link.match(/^https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9]+)/i);
    if(!match)return send(400,{success:false,error:'Valid channel link required'});
    const nums=Array.isArray(body.phoneNumbers)?body.phoneNumbers.map(v=>String(v).replace(/\D/g,'')).filter(v=>/^\d{8,15}$/.test(v)):[];
    const results=[];
    for(const number of nums){const e=sessions.get(number);if(!e||e.state!=='online'){results.push({number,success:false,error:'Bot not connected'});continue}
      try{const sock=e.sock;const fn=sock.newsletterMetadata||sock.newsletterFetchMetadata;const meta=await fn.call(sock,'invite',match[1]);await sock.newsletterFollow(meta.id);results.push({number,success:true,channelId:meta.id})}catch(err){results.push({number,success:false,error:err.message})}}
    return send(results.some(x=>x.success)?200:502,{success:results.some(x=>x.success),results})
  }
  if(isChannelReact){
    const body=await readBody();const nums=Array.isArray(body.phoneNumbers)?body.phoneNumbers.map(s=>String(s).replace(/\D/g,'')):[];
    const link=String(body.link||body.channelLink||body.postLink||'').trim();
    const post=link.match(/^https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9]+)\/([A-Za-z0-9_-]+)/i);
    if(!post)return send(400,{success:false,error:'Use channel post link'});
    let emojis=Array.isArray(body.emojis)?body.emojis:['❤️','👍','😮','🙏','😂'];
    const results=[];
    for(const number of nums){const e=sessions.get(number);if(!e||e.state!=='online'){results.push({number,success:false});continue}
      try{const sock=e.sock;const fn=sock.newsletterMetadata||sock.newsletterFetchMetadata;const meta=await fn.call(sock,'invite',post[1]);try{await sock.newsletterFollow(meta.id)}catch{}const emoji=emojis[results.length%emojis.length];await sock.newsletterReact(meta.id,post[2],emoji);results.push({number,success:true,emoji})}catch(err){results.push({number,success:false,error:err.message})}}
    const reactionsSent=results.filter(x=>x.success).length;
    return send(reactionsSent?200:502,{success:reactionsSent>0,reactionsSent,results})
  }
  if(isManage)return send(200,{success:true,message:'Manage login is handled on website.'});
  if(isPairPost||isPairGet){
    let number='';if(isPairPost){const body=await readBody();number=String(body.phoneNumber||body.number||'').replace(/\D/g,'')}else number=(requestUrl.searchParams.get('number')||'').replace(/\D/g,'');
    if(number.startsWith('0'))number='254'+number.slice(1);
    if(!number||number.length<8||number.length>15)return send(400,{success:false,error:'Enter valid number with country code'});
    if(sessions.get(number)?.state==='online'||isNumberAlreadyRegistered(number))return send(409,{success:false,code:'ALREADY_CONNECTED',error:'Already connected'});
    let sock=sessions.get(number)?.sock;
    if(!sock)sock=await startXeonBotInc(number);
    if(!sock)return send(503,{success:false,error:'Engine starting, try again'});
    if(sock.__pairCodePending)return send(429,{success:false,error:'Wait, code generating'});
    try{sock.__pairCodePending=true;await delay(2500);let rawCode='';
      for(let a=1;a<=3;a++){try{rawCode=await sock.requestPairingCode(number);if(rawCode)break}catch(e){await delay(2000)}}
      if(!rawCode)return send(503,{success:false,error:'Tap Generate again in 5 seconds'});
      const clean=String(rawCode).replace(/[^A-Z0-9]/gi,'').toUpperCase();
      const code=clean.slice(0,4)+'-'+clean.slice(4);
      return send(200,{success:true,pairingCode:code,code,displayCode:code,kingCode:code,state:'pairing'});
    }finally{if(sock)sock.__pairCodePending=false}
  }
})
const API_PORT=Number(process.env.PORT||process.env.PAIR_API_PORT||8000)
pairingApi.listen(API_PORT,'0.0.0.0',()=>console.log(`Kingmd V4 pairing engine API listening on port ${API_PORT}`))
try{const base=path.join(__dirname,'sessions');
  if(existsSync(base)){for(const num of fs.readdirSync(base).filter(f=>/^\d{8,15}$/.test(f))){if(!isNumberAlreadyRegistered(num))continue;startXeonBotInc(num).catch(e=>scheduleSessionReconnect(num))}}
  else if(existsSync(path.join(__dirname,'session')))startXeonBotInc('').catch(()=>{});
}catch(e){console.error(e.message)}
process.on('uncaughtException',err=>console.error('Uncaught Exception:',err))
process.on('unhandledRejection',err=>console.error('Unhandled Rejection:',err))