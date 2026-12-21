const fs=require("fs"),path=require("path");
const file=path.join(__dirname,"../../store.json");
try{if(!fs.existsSync(file)||!fs.readFileSync(file,"utf8").trim())fs.writeFileSync(file,"{}") }catch{}
const prem=path.join(__dirname,"../../premium.json");
try{if(!fs.existsSync(prem)||!fs.readFileSync(prem,"utf8").trim())fs.writeFileSync(prem,"[]")}catch{}
const ownerFile=path.join(__dirname,"../../data/owner.json");
const load=()=>{try{return JSON.parse(fs.readFileSync(file))}catch{return{}}};
const save=d=>fs.writeFileSync(file,JSON.stringify(d,null,2));
const num=j=>(j||"").split("@")[0].split(":")[0];
const isPrem=(j,fromMe=false)=>{if(fromMe)return true;const n=num(j);try{const owners=JSON.parse(fs.readFileSync(ownerFile,"utf8"));if(Array.isArray(owners)&&owners.map(num).includes(n))return true}catch{}try{const list=JSON.parse(fs.readFileSync(prem,"utf8"));if(Array.isArray(list))return list.map(num).includes(n);if(list&&typeof list==="object")return Object.entries(list).some(([k,v])=>num(k)===n&&(v===true||v?.active!==false));return false}catch{return false}};
async function react(sock,chat,m,e){try{await sock.sendMessage(chat,{react:{text:e,key:m.key}})}catch{}}

async function storeCommand(sock,chatId,message,args=[]){
 const sender=message.key.participant||chatId;
 const reply=async t=>{if(String(t).startsWith("❌"))await react(sock,chatId,message,"❌");return sock.sendMessage(chatId,{text:t},{quoted:message});};
 await react(sock,chatId,message,"🛒");
 if(typeof args==="string")args=args.trim()?args.trim().split(/\s+/):[];
 if(!Array.isArray(args))args=[];
 if(!args.length){let t=message.message?.conversation||message.message?.extendedTextMessage?.text||"";args=t.trim().split(/\s+/).slice(1)}
 let db=load();db[chatId]=db[chatId]||{items:[],owner:null};
 let store=db[chatId],sub=(args[0]||"").toLowerCase();

 if(!sub||sub==="list"){
   await react(sock,chatId,message,"✅");
   if(!store.items.length)return reply("🛒 *Store is empty*\nPremium owner: *.store add <item> = <price>*");
   let text="🛒 *STORE*\n\n";
   store.items.forEach((it,i)=>text+=`*${i+1}.* ${it.name} - ${it.price}\n`);
   text+="\nBuy: *.store buy <number>*";
   return reply(text);
 }

 if(sub==="buy"){
   let n=parseInt(args[1])-1,item=store.items[n];
   if(!item)return reply("❌ Item number not found. Type *.store list*");
   await react(sock,chatId,message,"✅");
   let ownerTag=store.owner?`@${num(store.owner)}`:"owner";
   return sock.sendMessage(chatId,{
     text:`🛒 *New Order!*\n\n👤 Buyer: @${num(sender)}\n📦 Item: *${item.name}*\n💰 Price: *${item.price}*\n\n${ownerTag} contact buyer to complete payment.`,
     mentions:[sender,store.owner].filter(Boolean)
   },{quoted:message});
 }

 // Below here premium only
 if(!isPrem(sender,!!message.key.fromMe)){await react(sock,chatId,message,"👑");return reply("👑 Premium only. Only premium can manage store.");}

 if(sub==="add"){
   let raw=args.slice(1).join(" "),[name,...rest]=raw.split("=");
   name=(name||"").trim();let price=rest.join("=").trim();
   if(!name||!price)return reply("❌ Use: *.store add Premium Bot = KSh 200*");
   store.owner=sender;
   store.items.push({name,price});
   save(db);await react(sock,chatId,message,"✅");
   return reply(`✅ Added to store!\n📦 ${name}\n💰 ${price}`);
 }
 if(sub==="remove"||sub==="delete"||sub==="del"){
   let n=parseInt(args[1])-1;
   if(!store.items[n])return reply("❌ Item number not found.");
   let removed=store.items.splice(n,1)[0];save(db);
   await react(sock,chatId,message,"🗑️");
   return reply("✅ Removed: *"+removed.name+"*");
 }
 if(sub==="clear"){
   store.items=[];save(db);
   await react(sock,chatId,message,"🗑️");
   return reply("✅ Store cleared.");
 }
 return reply("❌ Use *.store list / add / buy / remove / clear*");
}

module.exports=storeCommand;