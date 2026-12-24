const fs=require("fs"),path=require("path");
const file=path.join(__dirname,"../../ghost.json");
const prem=path.join(__dirname,"../../premium.json");
const load=()=>{try{return JSON.parse(fs.readFileSync(file))}catch{return{}}};
const save=d=>fs.writeFileSync(file,JSON.stringify(d,null,2));
const num=j=>(j||"").split("@")[0].split(":")[0];
const isPrem=j=>{try{return JSON.parse(fs.readFileSync(prem)).map(x=>String(x).replace(/\D/g,"")).includes(num(j))}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}

async function ghostCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=t=>sock.sendMessage(chatId,{text:t},{quoted:message});
 await react(sock,chatId,message,"👻");
 if(!isPrem(sender)&&!message.key.fromMe){await react(sock,chatId,message,"👑");return reply("👑 Premium only command.")}
 if(typeof args==="string")args=args.trim()?args.trim().split(/\s+/):[];
 if(!Array.isArray(args))args=[];
 if(!args.length){let t=message.message?.conversation||message.message?.extendedTextMessage?.text||"";args=t.trim().split(/\s+/).slice(1)}
 let db=load(),id=num(sender),sub=String(args[0]||"").trim().toLowerCase();

 if(!sub||sub==="status"){
   return reply(db[id]?"👻 Ghost Mode: *ON*\nYour commands will be deleted.\n*.ghost off* to stop":"👻 Ghost Mode: *OFF*\n*.ghost on* to start");
 }
 if(sub==="on"){
   db[id]=true;save(db);
   try{await sock.sendPresenceUpdate("unavailable",chatId)}catch{}
   await react(sock,chatId,message,"✅");
   return reply("👻 *Ghost Mode ON*\nI will delete your command messages and stay offline.");
 }
 if(sub==="off"){
   delete db[id];save(db);
   try{await sock.sendPresenceUpdate("available",chatId)}catch{}
   await react(sock,chatId,message,"✅");
   return reply("👻 *Ghost Mode OFF*");
 }
 return reply("❌ Use *.ghost on / off / status*");
}

// Check every message: delete command if sender is ghost
async function handleGhost(sock,message){
 try{
  if(message.key.fromMe)return;
  let sender=message.key.participant||message.key.remoteJid;
  let text=message.message?.conversation||message.message?.extendedTextMessage?.text||"";
  if(!text.startsWith("."))return;
  let db=load();
  if(!db[num(sender)])return;
  await sock.sendMessage(message.key.remoteJid,{delete:message.key});
 }catch(e){console.error("[ghost]",e.message)}
}

module.exports=ghostCommand;
module.exports.handleGhost=handleGhost;