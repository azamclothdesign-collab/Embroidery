"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { upload } from "../uploads";

/** Uploads one picture after another, so they are added in the order they were chosen. */
export function usePictureUploads(value: string[], onChange: (next: string[]) => void) {
  const [pending, setPending] = useState(0);
  const [percent, setPercent] = useState(0);
  const latest = useRef(value);
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    latest.current = value;
  }, [value]);

  /** `place` receives the newest list, because it may have changed while the file was uploading. */
  const send = (file: File, place: (list: string[], path: string) => string[]) => {
    setPending((n) => n + 1);
    queue.current = queue.current.then(async () => {
      setPercent(0);
      try {
        const { path } = await upload<{ path: string }>("image", file, setPercent);
        latest.current = place(latest.current, path);
        onChange(latest.current);
      } catch (error) {
        toast.error(`${file.name}: ${(error as Error).message}`);
      } finally {
        setPending((n) => n - 1);
      }
    });
  };

  return { send, pending, percent };
}
