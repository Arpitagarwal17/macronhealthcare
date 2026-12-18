"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LiveUpdates({version}:{version:number}) {
  const router=useRouter();
  useEffect(()=>{
    let active=true,checking=false,latest=version;
    const notify=(next:number)=>{
      if(!active||!Number.isSafeInteger(next)||next<=version)return;
      latest=next;
      if(!document.hidden)router.refresh();
    };
    const check=async()=>{
      if(document.hidden||!active||checking||!navigator.onLine)return;
      if(latest>version){notify(latest);return}
      checking=true;
      try{
        const r=await fetch("/api/site-version",{cache:"no-store"});
        if(r.ok)notify((await r.json()).version);
      }catch{/* Keep the current page usable offline. */}
      finally{checking=false}
    };
    const channel="BroadcastChannel" in window?new BroadcastChannel("macron-content"):null;
    if(channel)channel.onmessage=event=>notify(event.data?.version);
    const timer=window.setInterval(check,30000);
    document.addEventListener("visibilitychange",check);
    window.addEventListener("online",check);
    return ()=>{
      active=false;
      channel?.close();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",check);
      window.removeEventListener("online",check);
    };
  },[router,version]);
  return null;
}
