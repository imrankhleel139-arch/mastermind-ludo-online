const express=require("express"),http=require("http"),crypto=require("crypto"),path=require("path");
const {Server}=require("socket.io");const app=express(),server=http.createServer(app);
const io=new Server(server,{cors:{origin:process.env.ALLOWED_ORIGIN||"*"}});
const rooms=new Map(),PORT=process.env.PORT||3000;
app.use(express.json());app.use(express.static(path.join(__dirname,"public")));
app.get("/health",(_q,s)=>s.json({ok:true,rooms:rooms.size}));
app.get("/api/rooms/:code",(q,s)=>{const r=rooms.get(q.params.code.toUpperCase());if(!r)return s.status(404).json({error:"Room not found"});s.json({code:r.code,status:r.status,players:r.players.map(p=>({name:p.name,connected:p.connected})),maxPlayers:r.maxPlayers})});
function roomView(r){return {code:r.code,status:r.status,maxPlayers:r.maxPlayers,players:r.players.map(p=>({name:p.name,connected:p.connected}))}}
io.on("connection",socket=>{
socket.on("room:create",({name,maxPlayers=4}={},ack=()=>{})=>{let code;do{code=crypto.randomBytes(3).toString("hex").toUpperCase()}while(rooms.has(code));let r={code,host:socket.id,maxPlayers:Math.max(2,Math.min(4,+maxPlayers||4)),status:"waiting",players:[{id:socket.id,name:String(name||"Player").slice(0,20),connected:true}]};rooms.set(code,r);socket.join(code);ack({ok:true,room:roomView(r),isHost:true});io.to(code).emit("room:update",roomView(r))});
socket.on("room:join",({code,name}={},ack=()=>{})=>{let r=rooms.get(String(code||"").toUpperCase());if(!r)return ack({ok:false,error:"रूम कोड नहीं मिला"});if(r.status!=="waiting"||r.players.length>=r.maxPlayers)return ack({ok:false,error:"रूम भरा हुआ है या गेम शुरू हो गया है"});r.players.push({id:socket.id,name:String(name||"Player").slice(0,20),connected:true});socket.join(r.code);ack({ok:true,room:roomView(r),isHost:false});io.to(r.code).emit("room:update",roomView(r))});
socket.on("game:start",({code}={},ack=()=>{})=>{let r=rooms.get(String(code||"").toUpperCase());if(!r)return ack({ok:false,error:"रूम नहीं मिला"});if(r.host!==socket.id)return ack({ok:false,error:"केवल होस्ट शुरू कर सकता है"});if(r.players.length<2)return ack({ok:false,error:"कम से कम दो खिलाड़ी चाहिए"});r.status="playing";io.to(r.code).emit("game:started",{room:roomView(r)});ack({ok:true})});
socket.on("game:state",({code,state}={},ack=()=>{})=>{let r=rooms.get(String(code||"").toUpperCase());if(!r||r.status!=="playing"||!r.players.some(p=>p.id===socket.id))return ack({ok:false,error:"अनुमति नहीं"});socket.to(r.code).emit("game:state",state);ack({ok:true})});
socket.on("disconnect",()=>{for(const [id,r] of rooms){let p=r.players.find(x=>x.id===socket.id);if(p){p.connected=false;io.to(id).emit("room:update",roomView(r));if(r.players.every(x=>!x.connected))rooms.delete(id)}}});
});
server.listen(PORT,()=>console.log("MASTERMIND LUDO server on "+PORT));
