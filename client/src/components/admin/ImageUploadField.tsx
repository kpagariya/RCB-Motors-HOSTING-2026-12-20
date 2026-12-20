import { ImagePlus, Loader2, UploadCloud } from "lucide-react";
import { useState, type DragEvent } from "react";
import { toast } from "sonner";
import { contentUploadResponseSchema } from "@rcbmotors/shared";
import { usePasteImages } from "../../hooks/usePasteImages";
import { apiUpload } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/utils";

/**
 * Controlled image field: shows the current value, uploads through the
 * server-side sharp pipeline (POST /admin/content/upload by default, or the
 * dedicated logo endpoint), and also allows pasting a URL path.
 */
export function ImageUploadField({
  label = "Image",
  value,
  onChange,
  uploadPath = "/admin/content/upload",
  accept = "image/png,image/jpeg,image/webp",
  hint
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  uploadPath?: string;
  accept?: string;
  hint?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const result = await apiUpload(uploadPath, formData, contentUploadResponseSchema);
      onChange(result.url);
      toast.success("Image uploaded");
    } catch (error) {
      toast.error(errorMessage(error, "The image could not be uploaded."));
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  };

  const pasteZone = usePasteImages<HTMLDivElement>({
    onPasteFiles: (files) => {
      const file = files[0];
      if (!file) return;
      if (uploading) {
        toast("Please wait for the current upload to finish.");
        return;
      }
      void uploadFile(file);
    }
  });

  return (
    <div className="space-y-2">
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">{label}</p>
      <div
        {...pasteZone}
        tabIndex={0}
        aria-label={`${label}. Drop an image here, paste with Ctrl+V, or choose a file.`}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.focus();
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "rounded-2xl border border-dashed px-4 py-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/70",
          dragging ? "border-gold/70 bg-gold/[0.07]" : "border-line/20 bg-surface-raised/30"
        )}
      >
        <p className="flex items-center gap-2 text-xs text-muted">
          <UploadCloud aria-hidden="true" className="h-4 w-4 text-gold" />
          Drop an image here, paste (Ctrl+V), or choose a file below.
        </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {value ? (
          <img
            src={value}
            alt=""
            className="h-16 w-24 rounded-lg border border-line/15 bg-surface-raised object-contain"
          />
        ) : null}
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line/20 px-4 py-2 text-xs text-foreground hover:border-gold/40">
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {uploading ? "Uploading…" : "Upload image"}
          <input
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadFile(file);
            }}
          />
        </label>
          {hint ? <span className="text-xs text-muted">{hint}</span> : null}
        </div>
      </div>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="/uploads/…"
        aria-label={label}
        className="h-10 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-3 text-sm outline-none focus:border-gold/60"
      />
    </div>
  );
}
