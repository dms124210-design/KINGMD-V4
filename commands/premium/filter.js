const fs=require("fs"),path=require("path");
const file=path.join(__dirname,"../../filters.json");
const prem=path.join(__dirname,"../../premium.json");
const load=()=>{try{return JSON.parse(fs.readFileSync(file))}catch{return{}}};
const save=d=>fs.writeFileSync(file,JSON.stringify(d,null,2));
const isPrem=j=>{try{return JSON.parse(fs.readFileSync(prem)).map(String).includes(j.split("@")[0].split(":")[0])}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}

async function filterCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=t=>sock.sendMessage(chatId,{text:t},{quoted:message});
 await react(sock,chatId,message,"🧩");
 if(!isPrem(sender)&&!message.key.fromMe){await react(sock,chatId,message,"👑");return reply("👑 Premium only command.")}
 if(!args.length){let t=message.message?.conversation||message.message?.extendedTextMessage?.text||"";args=t.trim().split(/\s+/).slice(1)}
 let db=load(); db[chatId]=db[chatId]||{};
 let sub=(args[0]||"").toLowerCase();

 if(!sub)return reply("🧩 *Filter*\n\n*.filter add hello = Hi there!*\n*.filter list*\n*.filter remove hello*\n*.filter clear*");

 if(sub==="list"){
   let keys=Object.keys(db[chatId]);
   return reply(keys.length?"🧩 *Filters*\n\n"+keys.map(k=>`• *${k}* → ${db[chatId][k]}`).join("\n"):"📭 No filters here.");
 }
 if(sub==="clear"){db[chatId]={};save(db);await react(sock,chatId,message,"🗑️");return reply("✅ All filters deleted.")}
 if(sub==="remove"||sub==="delete"||sub==="del"){
   let key=args.slice(1).join(" ").toLowerCase();
   if(!db[chatId][key])return reply("❌ Filter not found: "+key);
   delete db[chatId][key];save(db);
   await react(sock,chatId,message,"🗑️");return reply("✅ Removed filter: *"+key+"*");
 }
 if(sub==="add"){
   let raw=args.slice(1).join(" ");
   let [key,...rest]=raw.split("=");
   key=(key||"").trim().toLowerCase();
   let value=rest.join("=").trim();
   if(!key||!value)return reply("❌ Use: *.filter add hello = Hi there!*");
   db[chatId][key]=value;save(db);
   await react(sock,chatId,message,"✅");
   return reply(`✅ Filter saved!\n*${key}* → ${value}`);
 }
 return reply("❌ Use *.filter add / list / remove / clear*");
}

// Call this for every message in main.js
async function handleFilter(sock,message){
 try{
  if(message.key.fromMe)return;
  let chatId=message.key.remoteJid;
  let text=(message.message?.conversation||message.message?.extendedTextMessage?.text||"").toLowerCase().trim();
  if(!text||text.startsWith("."))return;
  let db=load(),filters=db[chatId]||{};
  for(let key of Object.keys(filters)){
   if(text===key||text.includes(key)){
     await sock.sendMessage(chatId,{text:filters[key]},{quoted:message});
     break;
   }
  }
 }catch(e){console.error("[filter]",e.message)}
}

module.exports=filterCommand;
module.exports.handleFilter=handleFilter;