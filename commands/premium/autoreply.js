const fs=require("fs"),path=require("path");
const file=path.join(__dirname,"../../autoreply.json");
try{if(!fs.existsSync(file)||!fs.readFileSync(file,"utf8").trim())fs.writeFileSync(file,"{}") }catch{}
const prem=path.join(__dirname,"../../premium.json");
try{if(!fs.existsSync(prem)||!fs.readFileSync(prem,"utf8").trim())fs.writeFileSync(prem,"[]")}catch{}
const ownerFile=path.join(__dirname,"../../data/owner.json");
const load=()=>{try{return JSON.parse(fs.readFileSync(file))}catch{return{}}};
const save=d=>fs.writeFileSync(file,JSON.stringify(d,null,2));
const num=j=>(j||"").split("@")[0].split(":")[0];
const isPrem=(j,fromMe=false)=>{if(fromMe)return true;const n=num(j);try{const owners=JSON.parse(fs.readFileSync(ownerFile,"utf8"));if(Array.isArray(owners)&&owners.map(num).includes(n))return true}catch{}try{const list=JSON.parse(fs.readFileSync(prem,"utf8"));if(Array.isArray(list))return list.map(num).includes(n);if(list&&typeof list==="object")return Object.entries(list).some(([k,v])=>num(k)===n&&(v===true||v?.active!==false));return false}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}
let cooldown=new Map();

async function autoreplyCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=async t=>{if(String(t).startsWith("❌"))await react(sock,chatId,message,"❌");return sock.sendMessage(chatId,{text:t},{quoted:message});};
 await react(sock,chatId,message,"🤖");
 if(!isPrem(sender,!!message.key.fromMe)){await react(sock,chatId,message,"👑");return reply("👑 Premium only command.")}
 if(typeof args==="string")args=args.trim()?args.trim().split(/\s+/):[];
 if(!Array.isArray(args))args=[];
 if(!args.length){let t=message.message?.conversation||message.message?.extendedTextMessage?.text||"";args=t.trim().split(/\s+/).slice(1)}
 let db=load(),id=num(sock.user?.id||sender),sub=(args[0]||"").toLowerCase();

 if(!sub||sub==="status"){
   let a=db[id];
   await react(sock,chatId,message,"✅");
   return reply(a?.on?`🤖 AutoReply: *ON*\n💬 ${a.text}\n\n*.autoreply off* to stop`:"🤖 AutoReply: *OFF*\n\n*.autoreply on <message>*\nExample: *.autoreply on Hi, owner is busy*");
 }
 if(sub==="on"){
   let text=args.slice(1).join(" ")||db[id]?.text||"Hi! Owner is busy right now, will reply soon. 🤖";
   db[id]={on:true,text};save(db);
   await react(sock,chatId,message,"✅");
   return reply(`🤖 *AutoReply ON*\n💬 ${text}`);
 }
 if(sub==="off"){
   if(db[id])db[id].on=false;save(db);
   await react(sock,chatId,message,"✅");
   return reply("🤖 *AutoReply OFF*");
 }
 if(sub==="set"){
   let text=args.slice(1).join(" ");
   if(!text)return reply("❌ Use: *.autoreply set <message>*");
   db[id]={on:db[id]?.on||false,text};save(db);
   await react(sock,chatId,message,"✅");
   return reply(`✅ AutoReply message saved:\n💬 ${text}`);
 }
 return reply("❌ Use *.autoreply on / off / set / status*");
}

// Check every DM message
async function handleAutoreply(sock,message){
 try{
  if(message.key.fromMe)return;
  let chatId=message.key.remoteJid;
  if(chatId.endsWith("@g.us")||chatId==="status@broadcast")return;
  let text=message.message?.conversation||message.message?.extendedTextMessage?.text||"";
  if(!text||text.startsWith("."))return;
  let db=load(),a=db[num(sock.user?.id)];
  if(!a?.on)return;
  if(Date.now()-(cooldown.get(chatId)||0)<5*60*1000)return;
  cooldown.set(chatId,Date.now());
  await sock.sendMessage(chatId,{text:a.text},{quoted:message});
 }catch(e){console.error("[autoreply]",e.message)}
}

module.exports=autoreplyCommand;
module.exports.handleAutoreply=handleAutoreply;