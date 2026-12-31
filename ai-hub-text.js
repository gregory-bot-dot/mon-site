import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

// Public Firebase web configuration, identical to AI HUB. No provider keys are stored here.
const config = {
  apiKey: "AIzaSyBoQx6QYbwOY6flVMEdPx4fp_7hWb40NDg",
  authDomain: "ai-hub-security-5c5a2.firebaseapp.com",
  projectId: "ai-hub-security-5c5a2",
  storageBucket: "ai-hub-security-5c5a2.firebasestorage.app",
  messagingSenderId: "1009066593944",
  appId: "1:1009066593944:web:01df0dd204fe5a2c0acaed"
};
const AI_HUB_URL = "https://ai-hub-proxy.pasquet-gregory.workers.dev";
const emailOf=user=>typeof user?.email==="string"&&user.emailVerified===true?user.email.trim().toLowerCase():"";
export function matchingAccount(storyUser,hubUser){const email=emailOf(storyUser);return !!email&&email===emailOf(hubUser);}

export async function requestStorylabText({token,system,user,fetchImpl=fetch,timeoutMs=65000}){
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

let auth=null,ready=false,initError="",connecting=false;
const ownUser=()=>window.storylabAuth?.getCurrentUser()||null;
const state=()=>({ready,connecting,connected:ready&&matchingAccount(ownUser(),auth?.currentUser),hasHubUser:!!auth?.currentUser,error:initError});
const notify=()=>window.dispatchEvent(new CustomEvent("storylab-aihub-state"));
async function toggle(){
  if(!ownUser())throw Error("Connecte-toi d’abord à Storylab.");
  if(!ready||!auth)throw Error(initError||"Connexion AI HUB en cours d’initialisation.");
  if(connecting)return;
  connecting=true;notify();
  try{
    if(auth.currentUser){await signOut(auth);return;}
    const provider=new GoogleAuthProvider();
    provider.setCustomParameters({login_hint:ownUser().email||""});
    const result=await signInWithPopup(auth,provider);
    if(!matchingAccount(ownUser(),result.user)){await signOut(auth);throw Error("Choisis le même compte Google que dans Storylab.");}
  }finally{connecting=false;notify();}
}
async function complete(system,user){
  if(!state().connected)throw Error("Connecte AI HUB avec le même compte Google que Storylab. Aucun appel Agnes n’a été effectué.");
  const current=auth.currentUser,story=ownUser();
  const token=await current.getIdToken();
  if(ownUser()?.uid!==story.uid||auth.currentUser?.uid!==current.uid||!state().connected)throw Error("La session a changé. Reconnecte AI HUB.");
  const result=await requestStorylabText({token,system,user});
  if(ownUser()?.uid!==story.uid||auth.currentUser?.uid!==current.uid||!state().connected)throw Error("Session modifiée pendant la demande.");
  return result;
}
window.storylabTextAI={state,toggle,complete};
window.addEventListener("storylab-auth-state",notify);
try{
  auth=getAuth(initializeApp(config,"storylab-aihub-text"));
  await setPersistence(auth,browserLocalPersistence);
  onAuthStateChanged(auth,notify);
  await auth.authStateReady();
  ready=true;
}catch(e){initError="Connexion AI HUB indisponible : "+(e.code||e.message);}
finally{notify();}
