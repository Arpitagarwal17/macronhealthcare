"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, Presentation, Share2, X } from "lucide-react";
import { exportName } from "./exportBasket";
import styles from "./Basket.module.css";

export const exportLabels = {
  "pdf-share": "Share PDF",
  "pdf-download": "Download PDF",
  ppt: "Export PowerPoint",
};
export type ExportAction = keyof typeof exportLabels;

type Props = {
  action: ExportAction;
  suggestion: string;
  onCancel: () => void;
  onConfirm: (fileName: string, remember: boolean) => void;
};

export default function ExportNameDialog({action, suggestion, onCancel, onConfirm}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const isPpt = action === "ppt";
  const label = exportLabels[action];
  const suffix = isPpt ? ".pptx" : ".pdf";
  const FileIcon = isPpt ? Presentation : FileText;
  const ActionIcon = action === "pdf-share" ? Share2 : Download;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    field.current?.focus({preventScroll:true});
    field.current?.select();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
      if (trigger instanceof HTMLElement) trigger.focus({preventScroll:true});
    };
  }, []);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="export-title"
      onCancel={e => {e.preventDefault(); onCancel()}}
      onClick={e => {if (e.target === e.currentTarget) onCancel()}}>
      <form onSubmit={event => {
        event.preventDefault();
        const name = exportName(field.current?.value ?? "");
        if (!name) {
          setError("Enter a valid file name.");
          field.current?.focus();
          return;
        }
        onConfirm(name, new FormData(event.currentTarget).has("remember"));
      }}>
        <div className={styles.heading}>
          <FileIcon size={25} strokeWidth={1.8} aria-hidden />
          <h2 id="export-title">{label}</h2>
          <button type="button" aria-label="Close" onClick={onCancel}><X size={19} /></button>
        </div>
        <div className={styles.formBody}>
          <label htmlFor="export-name">File name</label>
          <div className={styles.field}>
            <input id="export-name" ref={field} maxLength={80} autoComplete="off" spellCheck={false}
              defaultValue={exportName(suggestion) || "Macron Visual Aids"}
              aria-describedby={error ? "export-name-error" : "export-suffix"} aria-invalid={!!error}
              onChange={() => { if (error) setError("") }} />
            <span id="export-suffix">{suffix}</span>
          </div>
          {error && <p id="export-name-error" role="alert">{error}</p>}
          <label className={styles.check}>
            <input type="checkbox" name="remember" />
            Save this selection in this browser
          </label>
          <div className={styles.confirm}>
            <button type="button" onClick={onCancel}>Cancel</button>
            <button type="submit"><ActionIcon size={17} aria-hidden />{label}</button>
          </div>
        </div>
      </form>
    </dialog>
  );
}