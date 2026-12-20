import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  UploadCloud
} from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import {
  carAdminDetailSchema,
  type CarAdminDetail,
  type CarImageDto
} from "@rcbmotors/shared";
import { usePasteImages } from "../../hooks/usePasteImages";
import { apiDelete, apiPatch, apiUpload } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { cn } from "../../lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

interface PendingUpload {
  id: string;
  file: File;
  preview: string;
  error?: string;
}

export function CarImageManager({
  carId,
  images,
  canEdit,
  onUpdated
}: {
  carId: string;
  images: CarImageDto[];
  canEdit: boolean;
  onUpdated: (car: CarAdminDetail) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CarImageDto | null>(null);

  const sorted = [...images].sort((a, b) => {
    if (a.isCover !== b.isCover) return a.isCover ? -1 : 1;
    return a.order - b.order;
  });

  const resetPending = () => {
    setPending((current) => {
      for (const item of current) URL.revokeObjectURL(item.preview);
      return [];
    });
  };

  const addFiles = (fileList: FileList | File[]) => {
    const accepted: PendingUpload[] = [];
    for (const file of Array.from(fileList)) {
      if (!ACCEPTED.includes(file.type) || !ACCEPTED_EXTENSIONS.test(file.name)) {
        toast.error(`${file.name}: use a JPG, PNG or WebP image.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name}: the limit is 5 MB per image.`);
        continue;
      }
      accepted.push({
        id: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file)
      });
    }

    if (accepted.length === 0) return;
    setPending((current) => [...current, ...accepted]);
    void upload([...pending, ...accepted]);
  };

  const upload = async (queue: PendingUpload[]) => {
    if (queue.length === 0 || busy) return;
    setBusy(true);
    setProgress(0);
    const formData = new FormData();
    for (const item of queue) formData.append("images", item.file);

    try {
      const updated = await apiUpload(
        `/admin/cars/${carId}/images`,
        formData,
        carAdminDetailSchema,
        { onProgress: setProgress }
      );
      toast.success(`${queue.length} photo${queue.length === 1 ? "" : "s"} uploaded`);
      resetPending();
      onUpdated(updated);
    } catch (error) {
      toast.error(errorMessage(error, "Could not upload those images."));
      setPending((current) =>
        current.map((item) => ({ ...item, error: "Upload failed — try again." }))
      );
    } finally {
      setBusy(false);
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const reorder = async (ordered: CarImageDto[]) => {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await apiPatch(
        `/admin/cars/${carId}/images/reorder`,
        { imageIds: ordered.map((image) => image.id) },
        carAdminDetailSchema
      );
      onUpdated(updated);
      toast.success("Photo order saved");
    } catch (error) {
      toast.error(errorMessage(error, "Could not save the photo order."));
    } finally {
      setBusy(false);
    }
  };

  const moveImage = (image: CarImageDto, direction: -1 | 1) => {
    const currentIndex = sorted.findIndex((item) => item.id === image.id);
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= sorted.length) return;
    const ordered = [...sorted];
    const [moved] = ordered.splice(currentIndex, 1);
    if (!moved) return;
    ordered.splice(nextIndex, 0, moved);
    void reorder(ordered);
  };

  const setCover = async (image: CarImageDto) => {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await apiPatch(
        `/admin/cars/${carId}/images/${image.id}/cover`,
        {},
        carAdminDetailSchema
      );
      onUpdated(updated);
      toast.success("Cover photo updated");
    } catch (error) {
      toast.error(errorMessage(error, "Could not set the cover photo."));
    } finally {
      setBusy(false);
    }
  };

  const removeImage = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const updated = await apiDelete(
        `/admin/cars/${carId}/images/${deleteTarget.id}`,
        carAdminDetailSchema
      );
      onUpdated(updated);
      toast.success("Photo removed");
      setDeleteTarget(null);
    } catch (error) {
      toast.error(errorMessage(error, "Could not remove that photo."));
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!canEdit) return;
    if (event.dataTransfer.files.length > 0) addFiles(event.dataTransfer.files);
  };

  const pasteZone = usePasteImages<HTMLDivElement>({
    enabled: canEdit,
    onPasteFiles: (files) => {
      if (busy) {
        toast("Please wait for the current upload to finish.");
        return;
      }
      addFiles(files);
    }
  });

  const handleImageDrop = (event: DragEvent<HTMLLIElement>, target: CarImageDto) => {
    event.preventDefault();
    if (!draggedId || draggedId === target.id) return;
    const fromIndex = sorted.findIndex((image) => image.id === draggedId);
    const toIndex = sorted.findIndex((image) => image.id === target.id);
    if (fromIndex < 0 || toIndex < 0) return;
    const ordered = [...sorted];
    const [moved] = ordered.splice(fromIndex, 1);
    if (!moved) return;
    ordered.splice(toIndex, 0, moved);
    setDraggedId(null);
    void reorder(ordered);
  };

  return (
    <div className="space-y-4">
      {canEdit ? (
        <div
          {...pasteZone}
          tabIndex={0}
          aria-label="Car photos. Drop photos here, paste with Ctrl+V, or choose files."
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.focus();
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "rounded-2xl border border-dashed px-5 py-7 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/70",
            dragging
              ? "border-gold/70 bg-gold/[0.07]"
              : "border-line/20 bg-surface-raised/30"
          )}
        >
          <UploadCloud aria-hidden="true" className="mx-auto h-8 w-8 text-gold" />
          <p className="mt-3 text-sm font-medium">Drop photos here, paste (Ctrl+V), or choose files</p>
          <p className="mt-1 text-xs text-muted">
            JPG, PNG or WebP · up to 5 MB each · up to 20 at a time. Images are converted to WebP
            and given thumbnails automatically.
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            id="car-image-input"
            onChange={(event) => {
              if (event.target.files) addFiles(event.target.files);
            }}
          />
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <ImagePlus aria-hidden="true" className="h-4 w-4" />
            Choose photos
          </Button>
        </div>
      ) : null}

      {progress !== null ? (
        <div className="rounded-xl border border-line/10 bg-surface-raised/50 px-4 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 text-muted">
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              Uploading and converting…
            </span>
            <span className="font-medium text-gold">{progress}%</span>
          </div>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-line/10"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Image upload progress"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-gold transition-transform duration-200 ease-out motion-reduce:transition-none"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress / 100))})` }}
            />
          </div>
        </div>
      ) : null}

      {pending.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {pending.map((item) => (
            <li
              key={item.id}
              className="overflow-hidden rounded-xl border border-line/12 bg-surface-raised/40"
            >
              <div className="relative aspect-[4/3]">
                <img
                  src={item.preview}
                  alt={`Preview of ${item.file.name}`}
                  className="h-full w-full object-cover opacity-80"
                />
                <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-white">
                  Pending
                </span>
              </div>
              <div className="p-2">
                <p className="truncate text-xs font-medium" title={item.file.name}>
                  {item.file.name}
                </p>
                <p className="mt-0.5 text-[0.68rem] text-muted">
                  {(item.file.size / 1024 / 1024).toFixed(1)} MB
                  {item.error ? <span className="text-red-500"> · {item.error}</span> : null}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-line/10 bg-surface/40 px-4 py-6 text-center text-sm text-muted">
          No photos yet. Add at least four for a strong listing.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((image, index) => (
            <li
              key={image.id}
              draggable={canEdit && !busy}
              onDragStart={() => setDraggedId(image.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleImageDrop(event, image)}
              className={cn(
                "group overflow-hidden rounded-xl border bg-surface-raised/40",
                image.isCover ? "border-gold/50" : "border-line/12",
                canEdit && !busy && "cursor-grab active:cursor-grabbing",
                draggedId === image.id && "opacity-60"
              )}
            >
              <div className="relative aspect-[4/3]">
                <img
                  src={image.thumbnailUrl}
                  alt={image.alt}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                {image.isCover ? (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.14em] text-[#17130a]">
                    <Star aria-hidden="true" className="h-3 w-3 fill-current" />
                    Cover
                  </span>
                ) : null}
                <span className="absolute right-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[0.6rem] font-semibold text-white">
                  {index + 1}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 p-2">
                <div className="flex items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={`Move ${image.alt} earlier`}
                    disabled={!canEdit || busy || index === 0}
                    onClick={() => moveImage(image, -1)}
                  >
                    <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={`Move ${image.alt} later`}
                    disabled={!canEdit || busy || index === sorted.length - 1}
                    onClick={() => moveImage(image, 1)}
                  >
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {canEdit ? (
                  <div className="flex items-center gap-0.5">
                    {!image.isCover ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-gold"
                        aria-label={`Set ${image.alt} as cover`}
                        title="Set as cover"
                        disabled={busy}
                        onClick={() => setCover(image)}
                      >
                        <Star aria-hidden="true" className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                      aria-label={`Delete ${image.alt}`}
                      title="Delete photo"
                      disabled={busy}
                      onClick={() => setDeleteTarget(image)}
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canEdit && sorted.length > 1 ? (
        <p className="text-xs text-muted">
          Drag photos to reorder, or use the arrow buttons. The first photo is the cover and appears
          on listing cards.
        </p>
      ) : null}

      <Modal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this photo?"
        description={
          deleteTarget
            ? `“${deleteTarget.alt}” will be removed from this listing. If it is the cover, the next photo becomes the cover.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => void removeImage()}
              disabled={busy}
            >
              {busy ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Deleting…
                </>
              ) : (
                "Delete photo"
              )}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          The image file is removed from storage when no other listing uses it.
        </p>
      </Modal>
    </div>
  );
}
