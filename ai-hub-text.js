/* Same-origin session relay. Never read or copy raw Firebase credentials. */
const origin=location.origin;
const channel="storylab-aihub-v2";
let frame=null,serial=0,refreshInFlight=null,refreshVersion=0;
const pending=new Map();
let info={ready:false,connected:false,hasHubUser:false,error:""};
const ownUser=()=>window.storylabAuth?.getCurrentUser()||null;
const ownEmail=()=>{const u=ownUser();return typeof u?.email==="string"&&u.emailVerified===true?u.email.trim().toLowerCase():"";};
let checkedEmail="";
const state=()=>({...info,connected:!!ownEmail()&&checkedEmail===ownEmail()&&info.connected,connecting:false});
const notify=()=>window.dispatchEvent(new CustomEvent("storylab-aihub-state"));
function rpc(type,fields={},timeout=8000){
  if(!frame?.contentWindow)return Promise.reject(Error("Session AI HUB en cours de chargement."));
  const id=String(++serial);
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending.delete(id);reject(Error(type==="state"?"Session AI HUB non détectée. Ouvre AI HUB, puis actualise la connexion.":"AI HUB met trop de temps à répondre."));},timeout);
    pending.set(id,{resolve,reject,timer,type});
    frame.contentWindow.postMessage({channel,id,type,...fields},origin);
  });
}
window.addEventListener("message",event=>{
  if(event.origin!==origin||event.source!==frame?.contentWindow||event.data?.channel!==channel)return;
  const msg=event.data;
  if(msg.type==="changed"){refresh();return;}
  if(msg.type!=="response")return;
  const p=pending.get(msg.id);if(!p)return;
  clearTimeout(p.timer);pending.delete(msg.id);
  if(msg.error)p.reject(Error(msg.error));else p.resolve(msg.result);
});
async function refresh(){
  const email=ownEmail();
  if(!email){checkedEmail="";info={ready:false,connected:false,hasHubUser:false,error:""};notify();return false;}
  if(refreshInFlight?.email===email)return refreshInFlight.promise;
  const version=++refreshVersion;
  const promise=(async()=>{
    try{
      const data=await rpc("state",{email},12000);
      if(version!==refreshVersion||ownEmail()!==email)return false;
      checkedEmail=email;info={...data,error:data.error?"Session AI HUB : "+data.error:""};notify();return state().connected;
    }catch(e){
      if(version===refreshVersion&&ownEmail()===email){checkedEmail=email;info={ready:false,connected:false,hasHubUser:false,error:e.message};notify();}
      return false;
    }finally{if(refreshInFlight?.version===version)refreshInFlight=null;}
  })();
  refreshInFlight={email,version,promise};return promise;
}
async function complete(system,user){
  const story=ownUser(),email=ownEmail();
  if(!email||(!state().connected&&!await refresh()))throw Error("Connecte AI HUB avec le même compte Google que Storylab. Aucun appel Agnes.");
  if(ownUser()?.uid!==story?.uid||ownEmail()!==email)throw Error("Session Storylab modifiée.");
  const result=await rpc("complete",{email,system,user},70000);
  if(ownUser()?.uid!==story?.uid||ownEmail()!==email)throw Error("Session Storylab modifiée.");
  return result;
}
function mount(){
  if(frame)return;
  frame=document.createElement("iframe");frame.hidden=true;frame.title="Session AI HUB";frame.setAttribute("aria-hidden","true");frame.addEventListener("load",refresh);
  frame.src="./ai-hub-session.html?v=1";document.body.append(frame);
}
function refreshConnection(){
  // Reload only this invisible document, not Storylab, when a stale session
  // needs to be read again; never interrupt an active completion.
  if(!frame||Array.from(pending.values()).some(p=>p.type==="complete"))return refresh();
  if(state().connected)return refresh();
  ++refreshVersion;refreshInFlight=null;notify();
  frame.src="./ai-hub-session.html?v=1";return false;
}
window.storylabTextAI={state,refresh,refreshConnection,complete};
window.addEventListener("storylab-auth-state",()=>{++refreshVersion;refreshInFlight=null;refresh();});
window.addEventListener("focus",()=>{if(ownEmail())refresh();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&ownEmail())refresh();});
mount();refresh();
