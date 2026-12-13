// Standalone command entry point; uses the existing channel-reaction implementation.
const channelReact = require('../channelreact');
async function chreact(sock,chat,msg,args=''){ const parts=String(args).trim().split(/\s+/).filter(Boolean); const settings=require('../../settings'); const sender=msg.key.participant||msg.key.remoteJid; const isOwner=require('../../lib/isOwner'); const owner=!!(msg.key.fromMe||await isOwner(sender,sock,chat)); return channelReact.execute(sock,msg,parts,settings.prefix||'.',{isOwnerUser:owner,isSudoUser:owner}); }
module.exports=chreact;
