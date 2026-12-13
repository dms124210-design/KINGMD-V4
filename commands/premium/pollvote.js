const { reply } = require('./store');
async function pollvote(sock,chat,msg,args=''){const parts=String(args).split('|').map(x=>x.trim()).filter(Boolean);if(parts.length<3||parts.length>13)return reply(sock,chat,msg,'Usage: .pollvote Question | Option 1 | Option 2 (up to 12 options).');const [question,...options]=parts;if(question.length>250||options.some(x=>x.length>100))return reply(sock,chat,msg,'Keep the question under 250 characters and each option under 100.');return sock.sendMessage(chat,{poll:{name:question,values:options,selectableCount:1}},{quoted:msg});}
module.exports=pollvote;
