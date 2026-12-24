"use client";

import { FileArchive, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/cn";

/** XHR (not fetch) so large ZIP uploads can show progress. */
export function upload<T>(kind: "image" | "package", file: File, onProgress: (percent: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/admin/upload/${kind}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (body === null || typeof body !== "object") {
          reject(new Error(`Upload failed (${xhr.status})`));
          return;
        }
        resolve(body as T);
        return;
      }
      const problem = body as { title?: string; detail?: string; code?: string } | null;
      reject(new Error(problem?.title ?? problem?.detail ?? `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.ontimeout = () => reject(new Error("Upload timed out — try a smaller file or check your connection"));
    xhr.timeout = 10 * 60_000;
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

export type PackageInfo = { id: string; name: string; size: number; files: string[] };

export function ZipField({ value, onChange, error }: { value: PackageInfo | null; onChange: (next: PackageInfo) => void; error?: string | undefined }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const send = async (file: File | undefined) => {
    if (file === undefined) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      toast.error("Only .zip files are accepted");
      return;
    }
    try {
      setProgress(0);
      const result = await upload<{ packageId: string; name: string; size: number; files: string[] }>("package", file, setProgress);
      onChange({ id: result.packageId, name: result.name, size: result.size, files: result.files });
      toast.success("ZIP uploaded");
    } catch (uploadError) {
      toast.error((uploadError as Error).message);
    } finally {
      setProgress(null);
      if (input.current !== null) input.current.value = "";
    }
  };

  return (
    <div>
      <p className="field-label">Design ZIP file</p>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void send(e.dataTransfer.files[0]);
        }}
        className={cn(
          "rounded-2xl border-2 border-dashed p-5 transition",
          dragging ? "border-saffron bg-saffron-soft/40" : error !== undefined ? "border-danger" : "border-line",
        )}
      >
        {value !== null && (
          <div className="mb-4 flex items-start gap-3 rounded-xl bg-sand/70 p-3">
            <FileArchive className="mt-0.5 size-6 shrink-0 text-teal" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{value.name}</p>
              <p className="text-sm text-ink-soft">{formatBytes(value.size)}{value.files.length > 0 ? ` · ${value.files.length} files` : ""}</p>
              {value.files.length > 0 && (
                <details className="mt-1 text-sm">
                  <summary className="cursor-pointer text-teal">Show files</summary>
                  <ul className="mt-1 max-h-40 overflow-y-auto font-mono text-xs text-ink-soft" dir="ltr">
                    {value.files.map((file) => <li key={file}>{file}</li>)}
                  </ul>
                </details>
              )}
            </div>
          </div>
        )}
        <div className="flex flex-col items-center gap-2 text-center">
          {progress !== null ? (
            <>
              <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-teal transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-sm font-semibold">{progress < 100 ? `Uploading ${progress}%` : "Saving ZIP…"}</p>
            </>
          ) : (
            <>
              <UploadCloud className="size-7 text-muted" aria-hidden />
              <button type="button" className="btn btn-outline" onClick={() => input.current?.click()}>
                {value === null ? "Choose ZIP file" : "Replace ZIP"}
              </button>
              <p className="text-xs text-muted">or drag and drop · .zip only · no content check</p>
            </>
          )}
        </div>
      </div>
      {error !== undefined && <p className="field-error">{error}</p>}
      <input ref={input} type="file" accept=".zip,application/zip" hidden onChange={(e) => void send(e.target.files?.[0])} />
    </div>
  );
}
