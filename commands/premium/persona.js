const fs=require("fs"),path=require("path");
const file=path.join(__dirname,"../../persona.json");
try{if(!fs.existsSync(file)||!fs.readFileSync(file,"utf8").trim())fs.writeFileSync(file,"{}") }catch{}
const prem=path.join(__dirname,"../../premium.json");
try{if(!fs.existsSync(prem)||!fs.readFileSync(prem,"utf8").trim())fs.writeFileSync(prem,"[]")}catch{}
const ownerFile=path.join(__dirname,"../../data/owner.json");
const load=()=>{try{return JSON.parse(fs.readFileSync(file))}catch{return{}}};
const save=d=>fs.writeFileSync(file,JSON.stringify(d,null,2));
const num=j=>(j||"").split("@")[0].split(":")[0];
const isPrem=(j,fromMe=false)=>{if(fromMe)return true;const n=num(j);try{const owners=JSON.parse(fs.readFileSync(ownerFile,"utf8"));if(Array.isArray(owners)&&owners.map(num).includes(n))return true}catch{}try{const list=JSON.parse(fs.readFileSync(prem,"utf8"));if(Array.isArray(list))return list.map(num).includes(n);if(list&&typeof list==="object")return Object.entries(list).some(([k,v])=>num(k)===n&&(v===true||v?.active!==false));return false}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}

const PERSONAS={
 friendly:"You are friendly, warm and helpful. Use simple English and emojis sometimes.",
 savage:"You are savage and funny, roast lightly but never insult seriously. Short replies.",
 romantic:"You are sweet and romantic, caring tone, use ❤️ sometimes. Keep it clean.",
 teacher:"You are a patient teacher. Explain step by step in simple English with examples.",
 gangster:"You talk like a street gangster, slang, confident, funny. Keep it clean.",
 funny:"You are very funny, make jokes, use 😂, keep replies short and entertaining.",
 professional:"You are professional and formal, clear and respectful, no slang.",
 shy:"You are shy and cute, soft tone, use 🥺 sometimes, short replies."
};

async function personaCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=async t=>{if(String(t).startsWith("❌"))await react(sock,chatId,message,"❌");return sock.sendMessage(chatId,{text:t},{quoted:message});};
 await react(sock,chatId,message,"🎭");
 if(!isPrem(sender,!!message.key.fromMe)){await react(sock,chatId,message,"👑");return reply("👑 Premium only command.")}
 if(typeof args==="string")args=args.trim()?args.trim().split(/\s+/):[];
 if(!Array.isArray(args))args=[];
 if(!args.length){let t=message.message?.conversation||message.message?.extendedTextMessage?.text||"";args=t.trim().split(/\s+/).slice(1)}
 let db=load(),sub=(args[0]||"").toLowerCase();

 if(!sub||sub==="list"||sub==="status"){
   let cur=db[chatId];
   await react(sock,chatId,message,"✅");
   return reply(
     `🎭 *Persona*\nNow: *${cur?cur.name:"default"}*\n\n`+
     Object.keys(PERSONAS).map(p=>"• *"+p+"*").join("\n")+
     "\n\n*.persona savage*\n*.persona custom <describe>*\n*.persona off*"
   );
 }
 if(sub==="off"||sub==="default"||sub==="reset"){
   delete db[chatId];save(db);
   await react(sock,chatId,message,"✅");
   return reply("🎭 Persona OFF. Bot back to normal.");
 }
 if(sub==="custom"){
   let text=args.slice(1).join(" ");
   if(!text)return reply("❌ Use: *.persona custom You are a pirate who talks funny*");
   db[chatId]={name:"custom",prompt:text};save(db);
   await react(sock,chatId,message,"✅");
   return reply("🎭 *Custom Persona ON*\n"+text);
 }
 if(PERSONAS[sub]){
   db[chatId]={name:sub,prompt:PERSONAS[sub]};save(db);
   await react(sock,chatId,message,"✅");
   return reply(`🎭 *Persona changed to ${sub}!*\nNow chat with .ai and see.`);
 }
 return reply("❌ Persona not found. Type *.persona list*");
}

// AI command will use this
function getPersona(chatId){
 let db=load();
 return db[chatId]?.prompt||"You are a helpful WhatsApp bot assistant.";
}
function getPersonaName(chatId){
 let db=load();
 return db[chatId]?.name||"default";
}

module.exports=personaCommand;
module.exports.getPersona=getPersona;
module.exports.getPersonaName=getPersonaName;
module.exports.PERSONAS=PERSONAS;