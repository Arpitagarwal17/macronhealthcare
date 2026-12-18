"use client";

import { ArrowUpRight, Download, LoaderCircle } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { fetchAndDeliverFile, isNativeApp } from "./fileDelivery";
import { useWebsite } from "./WebsiteSettings";
import { productDownloads } from "@/data/downloads";
import styles from "./CatalogHeader.module.css";

export default function CatalogDocuments() {
  const {documents:d,visibility:v}=useWebsite();
  const downloads = [{ ...productDownloads.productCard,label:d.cardLabel,href:d.card,buttonLabel:"Download "+d.cardLabel },
    { ...productDownloads.productList,label:d.mrpLabel,href:d.mrp,buttonLabel:"Download "+d.mrpLabel,fileName:d.mrp.startsWith("/media/")?"macron-mrp-list.pdf":productDownloads.productList.fileName }];
  const [activeDownload, setActiveDownload] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState("");

  const handleDownload = async (
    event: MouseEvent<HTMLAnchorElement>,
    item: (typeof downloads)[number],
  ) => {
    if (!isNativeApp()) {
      return;
    }

    event.preventDefault();
    if (activeDownload) {
      return;
    }

    setActiveDownload(item.label);
    setDownloadError("");
    try {
      await fetchAndDeliverFile(item.href, item.fileName, {
        shareTitle: item.label,
      });
    } catch (error) {
      setDownloadError(
        error instanceof Error
          ? error.message
          : `${item.label} could not be shared. Please try again.`,
      );
    } finally {
      setActiveDownload(null);
    }
  };

  return (
    <>
      <div className={styles.documents}>
        {downloads.filter((_,i)=>i?v.mrpPDF:v.cardPDF).map(item => (
          <div className={styles.document} key={item.label}>
            <a href={item.href} target="_blank" rel="noopener noreferrer"
              aria-label={`View ${item.label} PDF in a new tab`}>
              {/ \d{4}$/.test(item.label)
                ? <>{item.label.slice(0, -5)}<span className={styles.year}>{item.label.slice(-5)}</span></>
                : item.label}
              <ArrowUpRight size={16} aria-hidden />
            </a>
            <a href={item.href} download={item.fileName} onClick={e => handleDownload(e, item)}
              aria-label={item.buttonLabel} title={item.buttonLabel} aria-busy={activeDownload === item.label}>
              {activeDownload === item.label ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <Download size={17} aria-hidden />}
            </a>
          </div>
        ))}
      </div>
      {downloadError && <p className={styles.error} role="alert">{downloadError}</p>}
    </>
  );
}