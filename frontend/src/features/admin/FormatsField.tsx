"use client";

import { Check, Loader2, Pencil, Plus, Settings2, Trash2, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { addFormatAction, removeFormatAction, renameFormatAction } from "@/actions/formats";
import type { DesignFormat } from "@/lib/types";

type Props = {
  initial: DesignFormat[];
  value: string[];
  onChange: (update: (current: string[]) => string[]) => void;
  error?: string | undefined;
};

const clean = (value: string) => value.toUpperCase().replaceAll(/[^A-Z0-9]/g, "").slice(0, 8);

/** Tick the formats in the ZIP; new labels can be added here and stay available for every design. */
export function FormatsField({ initial, value, onChange, error }: Props) {
  const [formats, setFormats] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [code, setCode] = useState("");
  const [pending, startTransition] = useTransition();
  const addButton = useRef<HTMLButtonElement>(null);
  const custom = formats.filter((format) => !format.isBuiltin);

  const closeAdd = () => {
    setAdding(false);
    setCode("");
    addButton.current?.focus();
  };

  const add = () =>
    startTransition(async () => {
      const result = await addFormatAction(code);
      if (!result.ok) return void toast.error(result.fields?.code ?? result.message);
      setFormats((list) => [...list, { code, isBuiltin: false, productCount: 0 }]);
      onChange((current) => [...current, code]);
      toast.success(`${code} added`);
      closeAdd();
    });

  return (
    <fieldset>
      <legend className="field-label">Formats in the ZIP</legend>
      <div className="grid grid-cols-3 gap-2">
        {formats.map((format) => (
          <label key={format.code} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold has-[:checked]:border-ink has-[:checked]:bg-sand">
            <input
              type="checkbox"
              className="accent-ink"
              checked={value.includes(format.code)}
              onChange={(e) => {
                const { checked } = e.target;
                onChange((current) => (checked ? [...current, format.code] : current.filter((f) => f !== format.code)));
              }}
            />
            <span className="min-w-0 truncate">{format.code}</span>
          </label>
        ))}
      </div>

      {adding ? (
        <div className="mt-3">
          <label htmlFor="new-format" className="field-label">New format</label>
          <div className="flex gap-2">
            <input
              id="new-format"
              autoFocus
              value={code}
              onChange={(e) => setCode(clean(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === "Escape") closeAdd();
                if (e.key !== "Enter") return;
                // Enter would otherwise submit the whole design form.
                e.preventDefault();
                if (code.length >= 2 && !pending) add();
              }}
              placeholder="PES"
              dir="ltr"
              autoComplete="off"
              aria-describedby="new-format-help"
              className="field min-h-11 min-w-0 flex-1 uppercase"
            />
            <button type="button" className="btn btn-dark px-4" disabled={pending || code.length < 2} onClick={add}>
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} Add
            </button>
            <button type="button" className="icon-btn shrink-0" onClick={closeAdd} aria-label="Cancel new format">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <p id="new-format-help" className="field-help">2 to 8 letters or numbers, like PDF, JEF or PES.</p>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button ref={addButton} type="button" className="btn btn-outline px-4 text-sm" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> Add format
          </button>
          {custom.length > 0 && (
            <button type="button" className="btn btn-ghost px-4 text-sm" aria-expanded={managing} onClick={() => setManaging((open) => !open)}>
              <Settings2 className="size-4" aria-hidden /> {managing ? "Done" : "Edit formats"}
            </button>
          )}
        </div>
      )}

      {managing && custom.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line px-3" aria-label="Added formats">
          {custom.map((format) => (
            <FormatRow
              key={format.code}
              format={format}
              onRenamed={(to) => {
                setFormats((list) => list.map((f) => (f.code === format.code ? { ...f, code: to } : f)));
                onChange((current) => current.map((f) => (f === format.code ? to : f)));
              }}
              onRemoved={() => {
                setFormats((list) => list.filter((f) => f.code !== format.code));
                onChange((current) => current.filter((f) => f !== format.code));
              }}
            />
          ))}
        </ul>
      )}
      {error !== undefined && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

function FormatRow({ format, onRenamed, onRemoved }: { format: DesignFormat; onRenamed: (code: string) => void; onRemoved: () => void }) {
  const [name, setName] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const rename = () =>
    startTransition(async () => {
      if (name === null || name.length < 2) return;
      if (name === format.code) return setName(null);
      const result = await renameFormatAction(format.code, name);
      if (!result.ok) return void toast.error(result.fields?.code ?? result.message);
      toast.success(`${format.code} is now ${name}`);
      onRenamed(name);
    });

  const remove = (confirmed: boolean) =>
    startTransition(async () => {
      const result = await removeFormatAction(format.code, confirmed);
      if (result.ok) {
        toast.success(`${format.code} removed`);
        return onRemoved();
      }
      if (result.code === "format_in_use") return setWarning(result.message);
      toast.error(result.message);
    });

  return (
    <li className="py-2">
      <div className="flex items-center gap-1">
        {name === null ? (
          <span className="flex-1 truncate font-semibold">
            {format.code}
            <span className="ms-2 text-xs font-normal text-muted">{format.productCount} design{format.productCount === 1 ? "" : "s"}</span>
          </span>
        ) : (
          <input
            autoFocus
            value={name}
            dir="ltr"
            aria-label={`New name for ${format.code}`}
            className="field min-h-10 min-w-0 flex-1 px-3 uppercase"
            onChange={(e) => setName(clean(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === "Escape") setName(null);
              if (e.key !== "Enter") return;
              e.preventDefault();
              rename();
            }}
          />
        )}
        {name === null ? (
          <button type="button" className="icon-btn" disabled={pending} aria-label={`Rename ${format.code}`} title="Rename" onClick={() => setName(format.code)}>
            <Pencil className="size-4" aria-hidden />
          </button>
        ) : (
          <button type="button" className="icon-btn" disabled={pending || name.length < 2} aria-label="Save name" title="Save name" onClick={rename}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
          </button>
        )}
        <button type="button" className="icon-btn text-danger" disabled={pending} aria-label={`Remove ${format.code}`} title="Remove" onClick={() => remove(false)}>
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
      {warning !== null && (
        <div role="alert" className="mt-1 rounded-lg bg-danger-soft p-3 text-sm">
          <p className="font-semibold text-danger">{warning}</p>
          <p className="mt-0.5 text-ink-soft">Removing it also takes the label off those designs. Their ZIP files do not change.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline min-h-10 px-3 text-sm text-danger" disabled={pending} onClick={() => remove(true)}>Remove anyway</button>
            <button type="button" className="btn btn-ghost min-h-10 px-3 text-sm" onClick={() => setWarning(null)}>Keep it</button>
          </div>
        </div>
      )}
    </li>
  );
}
