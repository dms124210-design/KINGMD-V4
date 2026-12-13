const { getConfig, reply, ownerOnly } = require('./store');
async function persona(sock,chat,msg,args=''){if(!(await ownerOnly(sock,chat,msg)))return reply(sock,chat,msg,'❌ Owner/sudo only.');const {cfg,save}=getConfig(sock);cfg.persona=String(args).trim().slice(0,500);save();return reply(sock,chat,msg,cfg.persona?`🎭 Persona saved: ${cfg.persona}`:'🎭 Persona cleared.');}
module.exports=persona;
