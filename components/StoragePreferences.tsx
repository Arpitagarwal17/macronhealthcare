"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { PREFERENCE_EVENT, PREFERENCE_KEY, readChoice, setStorageChoice, applyTemporaryChoice, type StorageChoice } from "@/lib/basketStorage";
import styles from "./StoragePreferences.module.css";

function listen(update: () => void) {
  const sync = (event: StorageEvent) => {
    if (!event.key || event.key === PREFERENCE_KEY) update();
  };
  window.addEventListener("storage", sync);
  window.addEventListener(PREFERENCE_EVENT, update);
  window.addEventListener("pageshow", update);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(PREFERENCE_EVENT, update);
    window.removeEventListener("pageshow", update);
  };
}

// undefined during hydration, null only after checking this browser.
export function useStorageChoice() {
  return useSyncExternalStore<StorageChoice | null | undefined>(listen, readChoice, () => undefined);
}

type Mode = "prompt" | "preferences" | "blocked";

function PreferencesDialog({ initial, current, onDismiss }: {
  initial: "prompt" | "preferences";
  current: StorageChoice | null;
  onDismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [mode, setMode] = useState<Mode>(initial);
  const [remember, setRemember] = useState(current === "remember");

  useEffect(() => {
    const modal = ref.current!;
    const changingMode = modal.open;
    if (!changingMode) modal.showModal();
    const heading = modal.querySelector("h2");
    if (heading && document.activeElement !== heading) heading.focus({preventScroll:true});
    if (changingMode) modal.scrollTop = 0;
  }, [mode]);

  useEffect(() => { setRemember(current === "remember"); }, [current]);

  function save(choice: StorageChoice) {
    if (!setStorageChoice(choice)) { setMode("blocked"); return; }
    ref.current?.close();
  }

  function back() {
    if (initial === "prompt" && mode === "preferences") setMode("prompt");
    else ref.current?.close();
  }

  return (
    <dialog ref={ref} className={styles.dialog} data-mode={mode} aria-labelledby={title}
      onClose={onDismiss} onCancel={event => { event.preventDefault(); back(); }}>
      {mode === "prompt" ? (
        <div className={styles.prompt}>
          <h2 id={title} tabIndex={-1}><ShieldCheck size={26} strokeWidth={1.8} aria-hidden /> Cookies &amp; privacy</h2>
          <p>We don’t use tracking cookies. May we remember your selections for future visits?</p>
          <div className={styles.actions}>
            <button type="button" onClick={()=>save("remember")}>Accept</button>
            <button type="button" onClick={()=>save("tab")}>Reject</button>
          </div>
          <div className={styles.links}>
            <button type="button" onClick={()=>setMode("preferences")}><SlidersHorizontal size={16} aria-hidden /> Manage preferences</button>
            <Link href="/cookie-policy#your-choice" prefetch={false} onClick={()=>ref.current?.close()}>Cookie Policy <ArrowUpRight size={15} aria-hidden /></Link>
          </div>
        </div>
      ) : mode === "preferences" ? (
        <div className={styles.sheet}>
          <div className={styles.head}>
            <h2 id={title} tabIndex={-1}><SlidersHorizontal size={23} strokeWidth={1.85} aria-hidden /> Cookie preferences</h2>
            <button type="button" className={styles.close} onClick={back} aria-label={initial==="prompt" ? "Back to cookie choices" : "Close preferences"}><X size={21} aria-hidden /></button>
          </div>
          <div className={styles.row}>
            <strong>Essential storage</strong><span className={styles.always}>Always on</span>
            <span className={styles.detail}>Saves your privacy choice.</span>
          </div>
          <label className={styles.row}>
            <strong>Optional storage</strong>
            <input type="checkbox" role="switch" aria-label="Optional storage" aria-describedby={title+"-option"} checked={remember} onChange={event=>setRemember(event.target.checked)}/>
            <span className={styles.detail} id={title+"-option"}>Remembers your selections between visits.</span>
          </label>
          <button className={styles.save} type="button" onClick={()=>save(remember?"remember":"tab")}>Save preferences</button>
        </div>
      ) : (
        <div className={styles.sheet}>
          <h2 id={title} tabIndex={-1}>Storage unavailable</h2>
          <p role="alert">Your browser couldn’t save this choice. Check its site data settings to change it.</p>
          <button type="button" className={styles.save} onClick={()=>{ applyTemporaryChoice(); ref.current?.close(); }}>Continue</button>
        </div>
      )}
    </dialog>
  );
}

export function CookiePrompt() {
  const current = useStorageChoice();
  const [dismissed, setDismissed] = useState(false);
  if (current !== null || dismissed) return null;
  return <PreferencesDialog initial="prompt" current={null} onDismiss={()=>setDismissed(true)} />;
}

export function StorageSummary() {
  const current = useStorageChoice();
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.summary}>
      <div aria-live="polite" aria-atomic="true">
        <span className={styles.setting}>Optional storage</span>
        <strong>{current === "remember" ? "On" : "Off"}</strong>
      </div>
      <button className={styles.manage} type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}>
        <SlidersHorizontal size={16} aria-hidden /> Manage preferences
      </button>
      {open && <PreferencesDialog initial="preferences" current={current ?? null} onDismiss={()=>setOpen(false)} />}
    </div>
  );
}
