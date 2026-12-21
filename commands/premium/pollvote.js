const fs=require("fs"),path=require("path");
const prem=path.join(__dirname,"../../premium.json");
try{if(!fs.existsSync(prem)||!fs.readFileSync(prem,"utf8").trim())fs.writeFileSync(prem,"[]")}catch{}
const ownerFile=path.join(__dirname,"../../data/owner.json");
const num=j=>(j||"").split("@")[0].split(":")[0];
const isPrem=(j,fromMe=false)=>{if(fromMe)return true;const n=num(j);try{const owners=JSON.parse(fs.readFileSync(ownerFile,"utf8"));if(Array.isArray(owners)&&owners.map(num).includes(n))return true}catch{}try{const list=JSON.parse(fs.readFileSync(prem,"utf8"));if(Array.isArray(list))return list.map(num).includes(n);if(list&&typeof list==="object")return Object.entries(list).some(([k,v])=>num(k)===n&&(v===true||v?.active!==false));return false}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}

async function pollvoteCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=async t=>{if(String(t).startsWith("❌"))await react(sock,chatId,message,"❌");return sock.sendMessage(chatId,{text:t},{quoted:message});};
 await react(sock,chatId,message,"🗳️");
 if(!isPrem(sender,!!message.key.fromMe)){await react(sock,chatId,message,"👑");return reply("👑 Premium only command.")}
 if(typeof args==="string")args=args.trim()?args.trim().split(/\s+/):[];
 if(!Array.isArray(args))args=[];
 if(!args.length){let t=message.message?.conversation||message.message?.extendedTextMessage?.text||"";args=t.trim().split(/\s+/).slice(1)}

 let raw=args.join(" ").trim();
 if(!raw)return reply(
   "🗳️ *Poll Vote*\n\n"+
   "*.pollvote Question | Option1 | Option2*\n\n"+
   "Example:\n*.pollvote Best bot? | SONIC PRO | Other Bot | No bot*"
 );

 let parts=raw.split("|").map(x=>x.trim()).filter(Boolean);
 let question=parts[0],options=parts.slice(1);

 if(!question||options.length<2)return reply("❌ Need question + at least 2 options.\n*.pollvote Best? | Yes | No*");
 if(options.length>12)return reply("❌ Maximum 12 options.");
 if(options.some(o=>o.length>100))return reply("❌ Option too long, keep short.");

 try{
   await sock.sendMessage(chatId,{
     poll:{
       name:question,
       values:options,
       selectableCount:1
     }
   });
   await react(sock,chatId,message,"✅");
 }catch(e){
   console.error("[pollvote]",e);
   await react(sock,chatId,message,"❌");
   return reply("❌ Failed: "+e.message);
 }
}

module.exports=pollvoteCommand;