"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";
import { toast } from "sonner";
import { isPicture } from "@/lib/pictures";

const fields = new Set<HTMLElement>();
let lastUsed: HTMLElement | null = null;

/** The only picture box on the page, or the one that is pointed at, focused or was used last. */
function targetField(): HTMLElement | null {
  const all = [...fields];
  if (all.length === 1) return all[0] ?? null;
  return all.find((field) => field.matches(":hover") || field.contains(document.activeElement)) ?? lastUsed;
}

/** Ctrl+V anywhere on the page puts a copied picture or screenshot into this picture box. */
export function usePastedPictures(field: RefObject<HTMLElement | null>, onPictures: (files: File[]) => void) {
  const onPaste = useEffectEvent((event: ClipboardEvent, element: HTMLElement) => {
    const data = event.clipboardData;
    if (data === null || document.querySelector("dialog[open]") !== null) return;
    const files = Array.from(data.files).filter(isPicture);
    if (files.length === 0) return;
    // Text copied from Word or Excel also carries a picture of itself; in a text box the text is meant.
    const typing = event.target instanceof Element && event.target.closest("input, textarea") !== null;
    if (typing && data.getData("text/plain").length > 0) return;
    const target = targetField();
    if (target === null && element === [...fields][0]) toast.info("Click the picture box you want, then press Ctrl+V again");
    if (target !== element) return;
    event.preventDefault();
    onPictures(files);
  });

  useEffect(() => {
    const element = field.current;
    if (element === null) return;
    const use = () => (lastUsed = element);
    const listener = (event: ClipboardEvent) => onPaste(event, element);
    fields.add(element);
    element.addEventListener("pointerdown", use);
    element.addEventListener("focusin", use);
    document.addEventListener("paste", listener);
    return () => {
      fields.delete(element);
      if (lastUsed === element) lastUsed = null;
      element.removeEventListener("pointerdown", use);
      element.removeEventListener("focusin", use);
      document.removeEventListener("paste", listener);
    };
  }, [field]);
}
