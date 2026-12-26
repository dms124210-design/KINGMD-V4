'use strict';
const { proto, generateWAMessageFromContent, downloadMediaMessage } = require('@whiskeysockets/baileys');
const persistent = require('./vvStore.js');
const MEDIA = ['imageMessage','videoMessage','audioMessage','documentMessage','stickerMessage'];
const WRAPPERS = ['ephemeralMessage','viewOnceMessage','viewOnceMessageV2','viewOnceMessageV2Extension','documentWithCaptionMessage'];
function findContext(value, depth=0) {
  if (!value || typeof value !== 'object' || depth > 10) return null;
  if (value.contextInfo?.quotedMessage) return value.contextInfo;
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') { const found=findContext(child,depth+1); if(found) return found; }
  }
  return null;
}
function unwrap(value) {
  let current=value;
  for(let i=0;i<10 && current && typeof current==='object';i++) {
    const key=WRAPPERS.find(k=>current[k]?.message);
    if(!key) break;
    current=current[key].message;
  }
  return current;
}
function getRawQuotedMessage(command) {
  return command?.quoted?.fakeObj?.message
    || findContext(command?.message)?.quotedMessage
    || findContext(command?.msg)?.quotedMessage
    || command?.msg?.contextInfo?.quotedMessage
    || command?.message?.extendedTextMessage?.contextInfo?.quotedMessage
    || null;
}
function isViewOnceMessage(value) {
  let current = value?.message || value;
  for (let depth = 0; depth < 10 && current && typeof current === 'object'; depth++) {
    const wrapper = WRAPPERS.find(key => current[key]?.message);
    if (!wrapper) break;
    if (wrapper.startsWith('viewOnceMessage')) return true;
    current = current[wrapper].message;
  }
  const type = MEDIA.find(key => current?.[key]);
  return !!(type && current[type]?.viewOnce);
}
function mediaInfo(record) {
  const content=unwrap(record?.message || record);
  const type=MEDIA.find(k=>content?.[k]);
  const media=type ? content[type] : null;
  return {content,type,media,complete:!!(media?.mediaKey && (media.directPath || media.url))};
}
async function revealViewOnce(sock, chatId, command, targetJid) {
  const context=findContext(command?.message) || findContext(command?.msg) || command?.quoted?.fakeObj?.message?.contextInfo || null;
  const direct=command?.quoted?.fakeObj?.message || context?.quotedMessage || command?.msg?.contextInfo?.quotedMessage || command?.message?.extendedTextMessage?.contextInfo?.quotedMessage || null;
  const stanzaId=context?.stanzaId || command?.quoted?.id || command?.quoted?.fakeObj?.key?.id || null;
  const candidateJids=[command?.quoted?.chat,context?.remoteJid,context?.remoteJidAlt,chatId,command?.key?.remoteJid,command?.key?.remoteJidAlt].filter(Boolean);
  let source=null;
  let info={complete:false};
  let recovered=false;

  // Prefer the saved original WAMessage (it has the sender key and full binary media fields).
  if(stanzaId){
    for(const jid of [...new Set(candidateJids)]){
      try{
        const found=await persistent.getMessage(stanzaId,jid) || await sock?.store?.loadMessage?.(jid,stanzaId);
        if(found && mediaInfo(found).complete){source=found;info=mediaInfo(found);recovered=true;break;}
      }catch(error){console.warn('[VV] Original message lookup failed:',error?.message||error);}
    }
    if(!info.complete){
      try{const found=await persistent.getMessage(stanzaId);if(found&&mediaInfo(found).complete){source=found;info=mediaInfo(found);recovered=true;}}catch{}
    }
  }
  if(!info.complete && direct){source=direct;info=mediaInfo(direct);}
  if(!info.complete && stanzaId){
    for(let attempt=0;attempt<6&&!info.complete;attempt++){
      await new Promise(resolve=>setTimeout(resolve,500));
      try{
        const candidates=await persistent.getMessagesByReference(stanzaId);
        const found=candidates.find(item=>mediaInfo(item).complete);
        if(found){source=found;info=mediaInfo(found);recovered=true;break;}
      }catch{}
    }
  }
  if(!info.complete)return false;
  const destination=targetJid||chatId||command?.key?.remoteJid;
  if(!destination||!sock?.user?.id)throw new Error('WhatsApp socket is not ready');
  const content=proto.Message.decode(proto.Message.encode(info.content).finish());
  delete content[info.type].viewOnce;
  content[info.type].contextInfo={};
  const generated=generateWAMessageFromContent(destination,content,{userJid:sock.user.id});
  try{
    await sock.relayMessage(destination,generated.message,{messageId:generated.key.id,additionalAttributes:{}});
    console.log('[VV] Recovered and relayed view-once media',JSON.stringify({mediaType:info.type,persistentRecovery:recovered,method:'relay'}));
    return true;
  }catch(relayError){
    console.warn('[VV] Direct relay failed; trying media resend:',relayError?.message||relayError);
    const originalKey=source?.key || command?.quoted?.fakeObj?.key || (stanzaId?{
      remoteJid:context?.remoteJid||chatId,
      participant:context?.participant||undefined,
      id:stanzaId,
      fromMe:false
    }:command?.key);
    const sourceMessage={...(source&&typeof source==='object'?source:{}),key:originalKey,message:info.content};
    const downloadOptions={
      logger:console,
      reuploadRequest:sock.updateMediaMessage?sock.updateMediaMessage.bind(sock):undefined
    };
    let buffer=null;
    let downloadError=null;
    // First pass the untouched stored WAMessage to Baileys. Replacing its
    // wrapped message too early can discard metadata used by media decryption.
    const candidates=[];
    if(source?.key?.id && source?.message) candidates.push(source);
    candidates.push(sourceMessage);
    for(let attempt=0;attempt<4 && !buffer;attempt++){
      const candidate=candidates[Math.min(attempt,candidates.length-1)];
      try{
        const result=await downloadMediaMessage(candidate,'buffer',{},downloadOptions);
        if(Buffer.isBuffer(result)&&result.length)buffer=result;
        else throw new Error('Downloaded media is empty');
      }catch(error){
        downloadError=error;
        if(attempt<3)await new Promise(resolve=>setTimeout(resolve,700*(attempt+1)));
      }
    }
    if(!Buffer.isBuffer(buffer)||!buffer.length){
      throw downloadError || new Error('WhatsApp could not decrypt the original media. The original message key may no longer be available.');
    }
    const media=info.media;
    const caption=media.caption||undefined;
    if(info.type==='imageMessage')await sock.sendMessage(destination,{image:buffer,mimetype:media.mimetype||'image/jpeg',caption});
    else if(info.type==='videoMessage')await sock.sendMessage(destination,{video:buffer,mimetype:media.mimetype||'video/mp4',caption});
    else if(info.type==='audioMessage')await sock.sendMessage(destination,{audio:buffer,mimetype:media.mimetype||'audio/ogg; codecs=opus',ptt:!!media.ptt});
    else if(info.type==='documentMessage')await sock.sendMessage(destination,{document:buffer,mimetype:media.mimetype||'application/octet-stream',fileName:media.fileName||'view-once-file',caption});
    else if(info.type==='stickerMessage')await sock.sendMessage(destination,{sticker:buffer});
    else throw new Error('Unsupported view-once media type: '+info.type);
    console.log('[VV] Recovered and resent view-once media',JSON.stringify({mediaType:info.type,persistentRecovery:recovered,method:'download-resend'}));
    return true;
  }
}
module.exports={revealViewOnce,getRawQuotedMessage,isViewOnceMessage};
