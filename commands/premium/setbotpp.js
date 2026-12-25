const fs=require("fs"),path=require("path");
const {downloadMediaMessage}=require("@whiskeysockets/baileys");
const prem=path.join(__dirname,"../../premium.json");
try{if(!fs.existsSync(prem)||!fs.readFileSync(prem,"utf8").trim())fs.writeFileSync(prem,"[]")}catch{}
const ownerFile=path.join(__dirname,"../../data/owner.json");
const profileDir=path.join(__dirname,"../../data/managebot-profile-pictures");
const nameDir=path.join(__dirname,"../../data/managebot-names");
const botNumber=sock=>String(sock?.user?.id||"").split(":")[0].replace(/\D/g,"");
const num=j=>(j||"").split("@")[0].split(":")[0];
const isPrem=(j,fromMe=false)=>{if(fromMe)return true;const n=num(j);try{const owners=JSON.parse(fs.readFileSync(ownerFile,"utf8"));if(Array.isArray(owners)&&owners.map(num).includes(n))return true}catch{}try{const list=JSON.parse(fs.readFileSync(prem,"utf8"));if(Array.isArray(list))return list.map(num).includes(n);if(list&&typeof list==="object")return Object.entries(list).some(([k,v])=>num(k)===n&&(v===true||v?.active!==false));return false}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}

async function setbotppCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=async t=>{if(String(t).startsWith("❌"))await react(sock,chatId,message,"❌");return sock.sendMessage(chatId,{text:t},{quoted:message});};
 let text=message.message?.conversation||message.message?.extendedTextMessage?.text||message.message?.imageMessage?.caption||"";
 let cmd=text.trim().split(/\s+/)[0].toLowerCase().replace(".","");
 if(typeof args==="string")args=args.trim()?args.trim().split(/\s+/):[];
 if(!Array.isArray(args))args=[];
 if(!args.length)args=text.trim().split(/\s+/).slice(1);

 await react(sock,chatId,message,cmd==="setbotname"||cmd==="setname"||cmd==="botname"?"✏️":"📸");
 if(!isPrem(sender,!!message.key.fromMe)){
   await react(sock,chatId,message,"👑");
   return reply("👑 Premium only command.");
 }

 // CHANGE NAME: .setbotname SONIC PRO
 if(cmd==="setbotname"||cmd==="setname"||cmd==="botname"){
   let name=args.join(" ").trim();
   if(!name)return reply("❌ Use: *.setbotname SONIC PRO*");
   if(name.length>25)return reply("❌ Name too long, maximum 25 letters.");
   try{
     const number=botNumber(sock);
     if(!number)return reply("❌ Could not identify this bot number; name was not changed.");
     fs.mkdirSync(nameDir,{recursive:true});
     const target=path.join(nameDir,number+".json");
     const temp=target+"."+process.pid+".tmp";
     fs.writeFileSync(temp,JSON.stringify({name},null,2),{mode:0o600});
     fs.renameSync(temp,target);
     await react(sock,chatId,message,"✅");
     return reply("✅ Menu name changed to: *"+name+"*\nℹ️ Your WhatsApp profile name was not changed.");
   }catch(e){
     await react(sock,chatId,message,"❌");
     return reply("❌ Failed: "+e.message);
   }
 }

 // CHANGE PP: reply image .setbotpp
 const quoted=message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
 const image=message.message?.imageMessage||message.message?.viewOnceMessage?.message?.imageMessage||message.message?.viewOnceMessageV2?.message?.imageMessage||quoted?.imageMessage||quoted?.viewOnceMessage?.message?.imageMessage||quoted?.viewOnceMessageV2?.message?.imageMessage;
 if(!image){await react(sock,chatId,message,"❌");return reply("📸 Reply to a photo with *.setbotpp*\n✏️ Change name: *.setbotname SONIC PRO*");}

 try{
   await reply("⏳ Updating the bot menu picture only...");
   const msg=quoted?{
     key:{
       remoteJid:chatId,
       id:message.message.extendedTextMessage.contextInfo.stanzaId,
       participant:message.message.extendedTextMessage.contextInfo.participant,
       fromMe:false
     },
     message:quoted
   }:message;

   const buffer=await downloadMediaMessage(msg,"buffer",{},{logger:console,reuploadRequest:sock.updateMediaMessage});
   if(!buffer)return reply("❌ Could not download image.");
   const number=botNumber(sock);
   if(!number)return reply("❌ Could not identify this bot number; picture was not changed.");
   fs.mkdirSync(profileDir,{recursive:true});
   const target=path.join(profileDir,number+".jpg");
   const temp=target+"."+process.pid+".tmp";
   fs.writeFileSync(temp,buffer,{mode:0o600});
   fs.renameSync(temp,target);
   await react(sock,chatId,message,"✅");
   return reply("✅ Bot menu picture changed!\nℹ️ Your WhatsApp profile picture was not changed.");
 }catch(e){
   console.error("[setbotpp]",e);
   await react(sock,chatId,message,"❌");
   return reply("❌ Failed: "+e.message);
 }
}

module.exports=setbotppCommand;