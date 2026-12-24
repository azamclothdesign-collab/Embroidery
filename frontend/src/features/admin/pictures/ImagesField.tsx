"use client";

import { ImagePlus, Loader2, Pencil, Star, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/mediaLoader";
import { isPicture } from "@/lib/pictures";
import { CropDialog } from "./CropDialog";
import { usePastedPictures } from "./usePastedPictures";
import { usePictureUploads } from "./usePictureUploads";

const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,.jpg,.jpeg,.jfif,.png,.webp,.avif,.gif,.bmp";

const isFileDrag = (event: DragEvent) => Array.from(event.dataTransfer.types).includes("Files");
const asFile = (blob: Blob, name: string) => new File([blob], `${name}.${blob.type === "image/webp" ? "webp" : "png"}`, { type: blob.type });
const isBmp = (file: File) => /bmp/i.test(file.type) || /\.bmp$/i.test(file.name);

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
  label?: string;
  help?: string;
  /** Fixed width ÷ height for the crop, or null for a free crop. */
  ratio?: number | null;
};

/** Add pictures by click, drop or Ctrl+V. Each one can be cropped before it is added and edited afterwards. */
export function ImagesField({ value, onChange, max = 8, label = "Images", help, ratio = null }: Props) {
  const field = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { send, pending, percent } = usePictureUploads(value, onChange);
  const [chosen, setChosen] = useState<File[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [fileDrag, setFileDrag] = useState(false);
  const canReorder = value.length > 1 && max > 1;
  const free = max - value.length - pending - chosen.length;
  const next = chosen[0];

  const choose = (files: File[]) => {
    const pictures = files.filter(isPicture);
    if (pictures.length === 0) return void toast.error("Choose a picture: JPG, PNG, WebP, GIF or BMP");
    // A single-picture box (logo, category, ad) replaces its picture.
    const room = max === 1 ? 1 : free;
    if (room <= 0) return void toast.error(`You can add up to ${max} pictures. Remove one first.`);
    if (pictures.length > room) toast.info(`Only the first ${room} will be added (up to ${max} pictures)`);
    setChosen((list) => [...list, ...pictures.slice(0, room)]);
  };

  const add = (file: File) => send(file, (list, path) => (max === 1 ? [path] : [...list, path].slice(0, max)));

  usePastedPictures(field, choose);

  const reorder = (from: number, to: number) => {
    const item = value[from];
    if (item === undefined || from === to || to < 0 || to >= value.length) return;
    const list = value.filter((_, index) => index !== from);
    list.splice(to, 0, item);
    onChange(list);
  };

  return (
    <div ref={field}>
      <p className="field-label">{label}</p>
      <ul
        className={cn("grid gap-3", max > 1 ? "grid-cols-3 sm:grid-cols-4" : ratio === null || ratio < 1 ? "max-w-40" : "max-w-96", fileDrag && "rounded-xl ring-2 ring-saffron ring-offset-2 ring-offset-paper")}
        onDragOver={(event) => {
          if (!isFileDrag(event)) return;
          event.preventDefault();
          setFileDrag(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFileDrag(false);
        }}
        onDrop={(event) => {
          if (!isFileDrag(event)) return;
          event.preventDefault();
          setFileDrag(false);
          choose(Array.from(event.dataTransfer.files));
        }}
      >
        {value.map((path, index) => (
          <li
            key={path}
            draggable={canReorder}
            onDragStart={(event) => {
              if (!canReorder) return;
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(index));
              setDragIndex(index);
            }}
            onDragEnd={() => {
              setDragIndex(null);
              setOverIndex(null);
            }}
            onDragOver={(event) => {
              if (isFileDrag(event) || dragIndex === null) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setOverIndex(index);
            }}
            onDrop={(event) => {
              if (isFileDrag(event) || dragIndex === null) return;
              event.preventDefault();
              event.stopPropagation();
              reorder(dragIndex, index);
              setDragIndex(null);
              setOverIndex(null);
            }}
            className={cn(
              "relative overflow-hidden rounded-xl border border-line bg-sand",
              canReorder && "cursor-grab active:cursor-grabbing",
              dragIndex === index && "opacity-50",
              overIndex === index && dragIndex !== index && "ring-2 ring-saffron",
            )}
            style={{ aspectRatio: ratio ?? 1 }}
          >
            <Image src={path} alt="" fill sizes={max === 1 && ratio !== null && ratio > 1 ? "384px" : "160px"} className="pointer-events-none object-contain" />
            {max > 1 &&
              (index === 0 ? (
                <span className="absolute start-1.5 top-1.5 rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-white">Cover</span>
              ) : (
                <button
                  type="button"
                  className="absolute start-1.5 top-1.5 flex size-8 items-center justify-center rounded-full border border-line bg-paper"
                  aria-label="Make cover image"
                  title="Make cover"
                  onClick={() => onChange([path, ...value.filter((p) => p !== path)])}
                >
                  <Star className="size-4" aria-hidden />
                </button>
              ))}
            <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1">
              <button
                type="button"
                className="flex h-8 items-center gap-1 rounded-full border border-line bg-paper px-2.5 text-xs font-semibold"
                aria-label={`Edit picture ${index + 1}`}
                onClick={() => setEditing(path)}
              >
                <Pencil className="size-3.5" aria-hidden /> Edit
              </button>
              <button
                type="button"
                className="flex size-8 items-center justify-center rounded-full border border-line bg-paper text-danger"
                aria-label={`Remove picture ${index + 1}`}
                title="Remove"
                onClick={() => onChange(value.filter((p) => p !== path))}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
        {(value.length < max || pending > 0) && (
          <li>
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={free <= 0}
              className={cn(
                "flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-1 text-center text-sm text-ink-soft hover:border-ink/40 hover:bg-sand",
                fileDrag ? "border-saffron bg-saffron-soft/40" : "border-line",
              )}
              style={{ aspectRatio: ratio ?? 1 }}
            >
              {pending > 0 ? <Loader2 className="size-6 animate-spin" aria-hidden /> : <ImagePlus className="size-6" aria-hidden />}
              {pending > 0 ? `${percent}%` : max === 1 ? "Add image" : "Add images"}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple={max > 1}
        hidden
        onChange={(event) => {
          choose(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <p className="field-help">
        {help ?? "Click, drop files here, or copy a picture and press Ctrl+V. JPG/JFIF, PNG, WebP, GIF or BMP (not HEIC)."}
        {max > 1 && " Drag to reorder. The first image is the cover."}
      </p>

      {next !== undefined && (
        <CropDialog
          key={`${next.name}-${chosen.length}`}
          source={next}
          title="Crop picture"
          ratio={ratio}
          doneLabel="Add picture"
          mustConvert={isBmp(next)}
          waiting={chosen.length - 1}
          onCancel={() => setChosen((list) => list.slice(1))}
          onDone={(cropped) => {
            setChosen((list) => list.slice(1));
            add(cropped === null ? next : asFile(cropped, "picture"));
          }}
          {...(ratio === null && !chosen.some(isBmp)
            ? {
                onAddAll: () => {
                  setChosen([]);
                  chosen.forEach(add);
                },
              }
            : {})}
        />
      )}
      {editing !== null && (
        <CropDialog
          source={mediaUrl(editing, 1600)}
          title="Edit picture"
          ratio={ratio}
          doneLabel="Save picture"
          onCancel={() => setEditing(null)}
          onDone={(cropped) => {
            const old = editing;
            setEditing(null);
            if (cropped !== null) send(asFile(cropped, "picture"), (list, path) => list.map((p) => (p === old ? path : p)));
          }}
        />
      )}
    </div>
  );
}
