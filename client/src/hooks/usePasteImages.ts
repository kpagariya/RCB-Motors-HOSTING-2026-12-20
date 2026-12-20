import { useEffect, useRef, type FocusEvent } from "react";
import { imageFilesFromTransfer } from "../lib/pasteImage";

/**
 * Paste-to-upload for an image dropzone.
 *
 * Spread the returned props onto the upload zone element. A clipboard paste
 * is handed to `onPasteFiles` only when the paste happens inside the zone,
 * or while the zone is hovered / focus-within (clicking the zone focuses it,
 * so Ctrl+V works after a click as well as on hover). Pastes carrying no
 * image files — plain text into a form field — are never intercepted.
 */
export function usePasteImages<T extends HTMLElement>({
  enabled = true,
  onPasteFiles
}: {
  enabled?: boolean;
  onPasteFiles: (files: File[]) => void;
}) {
  const zoneRef = useRef<T | null>(null);
  const activeRef = useRef(false);
  const handlerRef = useRef(onPasteFiles);

  useEffect(() => {
    handlerRef.current = onPasteFiles;
  }, [onPasteFiles]);

  useEffect(() => {
    if (!enabled) return;
    const onPaste = (event: ClipboardEvent) => {
      const zone = zoneRef.current;
      if (!zone) return;
      const target = event.target as Node | null;
      const inside = target ? zone.contains(target) : false;
      if (!inside && !activeRef.current) return;

      const files = imageFilesFromTransfer(event.clipboardData);
      if (files.length === 0) return;

      event.preventDefault();
      handlerRef.current(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [enabled]);

  return {
    ref: zoneRef,
    onMouseEnter: () => {
      activeRef.current = true;
    },
    onMouseLeave: () => {
      activeRef.current = false;
    },
    onFocus: () => {
      activeRef.current = true;
    },
    onBlur: (event: FocusEvent<T>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        activeRef.current = false;
      }
    }
  };
}
