/* Dedicated same-origin document: reuse AI HUB's default Firebase session. */
const config={
  apiKey: "AIzaSyBoQx6QYbwOY6flVMEdPx4fp_7hWb40NDg",
  authDomain: "ai-hub-security-5c5a2.firebaseapp.com",
  projectId: "ai-hub-security-5c5a2",
  storageBucket: "ai-hub-security-5c5a2.firebasestorage.app",
  messagingSenderId: "1009066593944",
  appId: "1:1009066593944:web:01df0dd204fe5a2c0acaed"
};
const AI_HUB_URL = "https://ai-hub-proxy.pasquet-gregory.workers.dev";
const emailOf=user=>typeof user?.email==="string"&&user.emailVerified===true?user.email.trim().toLowerCase():"";
function matchingAccount(storyUser,hubUser){const email=emailOf(storyUser);return !!email&&email===emailOf(hubUser);}

async function requestStorylabText({token,system,user,fetchImpl=fetch,timeoutMs=65000}){
  if(typeof token!=="string"||!token)throw Error("Connexion AI HUB requise.");
  if(typeof system!=="string"||typeof user!=="string"||!user.trim())throw Error("Demande textuelle invalide.");
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeoutMs);
  try{
    const response=await fetchImpl(AI_HUB_URL,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({provider:"groq",routing:"auto",mode:"auto",stream:false,systemPrompt:system,messages:[{role:"user",content:user}]}),signal:ctl.signal});
    const data=await response.json().catch(()=>({}));
    if(!response.ok){
      const error=typeof data.error==="string"?data.error:"AI HUB indisponible (HTTP "+response.status+").";
      const wait=Number(data.retryAfterMs);
      throw Error(error+(Number.isFinite(wait)&&wait>0?" Reprise conseillée après "+new Date(Date.now()+wait).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})+".":""));
    }
    const content=data?.choices?.[0]?.message?.content;
    if(typeof content!=="string"||!content.trim())throw Error("AI HUB n’a pas fourni de texte exploitable.");
    return {text:content.trim(),provider:response.headers.get("X-AI-HUB-Provider")||"",model:response.headers.get("X-AI-HUB-Model")||"",fallback:response.headers.get("X-AI-HUB-Fallback")==="true"};
  }catch(e){if(e.name==="AbortError")throw Error("AI HUB met trop de temps à répondre. Aucun nouvel appel automatique.");throw e;}
  finally{clearTimeout(timer);}
}


let auth=null,initialUser=null,initError="";
let resolveReady;
const initialReady=new Promise(r=>resolveReady=r);
const origin=location.origin;
function signal(type){if(window.parent!==window)window.parent.postMessage({channel:"storylab-aihub-v2",type},origin);}
function verifiedUser(){return auth?.currentUser||null;}
function stateFor(email){
  const u=verifiedUser(),expected=typeof email==="string"?email.trim().toLowerCase():"";
  return {ready:true,hasHubUser:!!u,connected:!!expected&&emailOf(u)===expected,error:initError};
}
async function initialize(){
  try{
    if(!window.firebase)throw Error("SDK Firebase indisponible.");
    firebase.initializeApp(config);
    auth=firebase.auth();
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    auth.onAuthStateChanged(user=>{
      initialUser=user;resolveReady();signal("changed");
    },e=>{initError=e.code||e.message;resolveReady();signal("changed");});
  }catch(e){initError=e.code||e.message;resolveReady();signal("changed");}
}
window.addEventListener("message",async event=>{
  const msg=event.data;
  if(window.parent===window||event.origin!==origin||event.source!==window.parent||msg?.channel!=="storylab-aihub-v2"||typeof msg.id!=="string")return;
  const reply=(result,error)=>window.parent.postMessage({channel:"storylab-aihub-v2",type:"response",id:msg.id,result,error},origin);
  try{
    await initialReady;
    if(msg.type==="state"){reply(stateFor(msg.email));return;}
    if(msg.type!=="complete")throw Error("Requête inconnue.");
    const u=verifiedUser();
    if(!stateFor(msg.email).connected)throw Error("Connecte AI HUB avec le même compte Google que Storylab.");
    const token=await u.getIdToken();
    if(verifiedUser()?.uid!==u.uid||!stateFor(msg.email).connected)throw Error("Session AI HUB modifiée.");
    const result=await requestStorylabText({token,system:msg.system,user:msg.user});
    if(verifiedUser()?.uid!==u.uid||!stateFor(msg.email).connected)throw Error("Session AI HUB modifiée.");
    reply(result);
  }catch(e){reply(null,e.message||"AI HUB indisponible.");}
});
initialize();
