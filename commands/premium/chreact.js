const fs=require("fs"),path=require("path");
const prem=path.join(__dirname,"../../premium.json");
try{if(!fs.existsSync(prem)||!fs.readFileSync(prem,"utf8").trim())fs.writeFileSync(prem,"[]")}catch{}
const ownerFile=path.join(__dirname,"../../data/owner.json");
const num=j=>(j||"").split("@")[0].split(":")[0];
const isPrem=(j,fromMe=false)=>{if(fromMe)return true;const n=num(j);try{const owners=JSON.parse(fs.readFileSync(ownerFile,"utf8"));if(Array.isArray(owners)&&owners.map(num).includes(n))return true}catch{}try{const list=JSON.parse(fs.readFileSync(prem,"utf8"));if(Array.isArray(list))return list.map(num).includes(n);if(list&&typeof list==="object")return Object.entries(list).some(([k,v])=>num(k)===n&&(v===true||v?.active!==false));return false}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}

async function chreactCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=async t=>{if(String(t).startsWith("❌"))await react(sock,chatId,message,"❌");return sock.sendMessage(chatId,{text:t},{quoted:message});};
 await react(sock,chatId,message,"📢");
 if(!isPrem(sender,!!message.key.fromMe)){await react(sock,chatId,message,"👑");return reply("👑 Premium only command.")}
 if(typeof args==="string")args=args.trim()?args.trim().split(/\s+/):[];
 if(!Array.isArray(args))args=[];
 if(!args.length){let t=message.message?.conversation||message.message?.extendedTextMessage?.text||"";args=t.trim().split(/\s+/).slice(1)}

 let link=args[0]||"";
 let emoji=args[1]||"❤️";

 if(!link)return reply(
   "📢 *Channel React*\n\n"+
   "*.chreact <channel post link> <emoji>*\n\n"+
   "Example:\n*.chreact https://whatsapp.com/channel/0029VaXXXX/123 ❤️*\n\n"+
   "Open channel post > Share > Copy link"
 );

 // Link format: whatsapp.com/channel/<invite>/<messageId>
 let match=link.match(/channel\/([A-Za-z0-9]+)(?:\/(\d+))?/);
 if(!match)return reply("❌ Wrong link. Copy channel post link correctly.");
 let invite=match[1],msgId=match[2];
 if(!msgId)return reply("❌ This is channel link, not post link.\nOpen one post inside channel, copy that post link. It must end with number like /123");

 try{
   await reply("⏳ Reacting "+emoji+" to channel post...");
   let meta=await sock.newsletterMetadata("invite",invite);
   let channelJid=meta.id;
   if(!channelJid)return reply("❌ Channel not found.");

   // Follow first if not following, some channels need it
   try{await sock.newsletterFollow(channelJid)}catch{}

   await sock.newsletterReactMessage(channelJid,msgId,emoji);
   await react(sock,chatId,message,"✅");
   return reply(`✅ Reacted ${emoji} to channel post!\n📢 ${meta.name||"Channel"}`);
 }catch(e){
   console.error("[chreact]",e);
   await react(sock,chatId,message,"❌");
   return reply("❌ Failed: "+e.message+"\nMake sure bot number follows that channel.");
 }
}

module.exports=chreactCommand;