"use client";

import { Check, Loader2, RotateCcw, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { cutOut, drawTurned, openPicture, turnedSize, type Box } from "@/lib/pictures";
import { CropArea } from "./CropArea";
import { isWhole, startBox, turnBox } from "./cropBox";

const MAX_SIDE = 2400;

type Props = {
  /** A new file, or the address of a picture that is already uploaded. */
  source: Blob | string;
  title: string;
  /** Fixed width ÷ height, or null for a free crop. */
  ratio?: number | null;
  doneLabel: string;
  /** The file type cannot be uploaded as it is, so it is always redrawn. */
  mustConvert?: boolean;
  /** Pictures still waiting after this one. */
  waiting?: number;
  /** null means nothing was changed. */
  onDone: (cropped: Blob | null) => void;
  onCancel: () => void;
  onAddAll?: () => void;
};

export function CropDialog({ source, title, ratio = null, doneLabel, mustConvert = false, waiting = 0, onDone, onCancel, onAddAll }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [turns, setTurns] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (element === null) return;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    let active = true;
    openPicture(source).then(
      (image) => {
        if (!active) return;
        setPicture(image);
        setBox(startBox(turnedSize(image, 0, MAX_SIDE), ratio));
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [source, ratio]);

  const size = picture === null ? null : turnedSize(picture, turns, MAX_SIDE);

  useEffect(() => {
    if (picture !== null && canvas.current !== null) drawTurned(canvas.current, picture, turns, turnedSize(picture, turns, MAX_SIDE));
  }, [picture, turns]);

  const changed = size !== null && box !== null && (turns !== 0 || !isWhole(box, size));

  const turn = () => {
    if (size === null || box === null) return;
    const next = { width: size.height, height: size.width };
    setTurns((turns + 1) % 4);
    setBox(ratio === null ? turnBox(box, size) : startBox(next, ratio));
  };

  const reset = () => {
    if (picture === null) return;
    setTurns(0);
    setBox(startBox(turnedSize(picture, 0, MAX_SIDE), ratio));
  };

  const done = async () => {
    if (canvas.current === null || box === null) return;
    if (!changed && !mustConvert) return onDone(null);
    setSaving(true);
    try {
      onDone(await cutOut(canvas.current, box));
    } catch (error) {
      toast.error((error as Error).message);
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="crop-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-auto max-h-[96dvh] w-[min(46rem,96vw)] max-w-none overflow-hidden rounded-[var(--radius-card)] bg-paper p-0 text-ink backdrop:bg-ink/60"
    >
      <div className="flex max-h-[96dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2 sm:px-5">
          <h2 id="crop-title" className="text-lg">
            {title}
            {waiting > 0 && <span className="ms-2 text-sm font-normal text-muted">{waiting} more after this</span>}
          </h2>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Cancel">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-48 flex-1 overflow-y-auto bg-sand px-6 py-6">
          {failed ? (
            <p role="alert" className="py-12 text-center font-semibold">
              This picture cannot be opened. Save it as JPG or PNG and try again.
            </p>
          ) : size === null || box === null ? (
            <div className="flex justify-center py-16" role="status" aria-label="Opening picture">
              <Loader2 className="size-7 animate-spin text-muted" aria-hidden />
            </div>
          ) : (
            <CropArea canvas={canvas} size={size} box={box} ratio={ratio} onBox={setBox} />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-5">
          {!failed && (
            <>
              <button type="button" className="btn btn-outline px-4" disabled={box === null || saving} onClick={turn}>
                <RotateCw className="size-4" aria-hidden /> Rotate
              </button>
              <button type="button" className="btn btn-ghost px-4" disabled={!changed || saving} onClick={reset}>
                <RotateCcw className="size-4" aria-hidden /> Undo changes
              </button>
            </>
          )}
          <span className="flex-1" />
          {waiting > 0 && onAddAll !== undefined && (
            <button type="button" className="btn btn-ghost px-4" disabled={saving} onClick={onAddAll}>
              Add all without cropping
            </button>
          )}
          {!failed && (
            <button type="button" className="btn btn-primary" disabled={box === null || saving} onClick={() => void done()}>
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
              {doneLabel}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
