const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "image/bmp": "bmp"
};

/**
 * Image files carried by a paste (or drop) transfer. Clipboard images often
 * arrive with a placeholder name ("image.png", "" or "blob"), so a file
 * without a usable extension gets a synthesised name that matches its type —
 * downstream validation and the server upload both key off the extension.
 */
export function imageFilesFromTransfer(
  data: DataTransfer | null | undefined
): File[] {
  if (!data) return [];

  const files: File[] = [];
  for (const file of Array.from(data.files ?? [])) {
    if (file.type.startsWith("image/")) files.push(file);
  }
  if (files.length === 0) {
    for (const item of Array.from(data.items ?? [])) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
  }

  return files.map((file) => {
    if (/\.(jpe?g|png|webp|gif|avif|svg|bmp)$/i.test(file.name)) return file;
    const extension = EXTENSION_BY_TYPE[file.type] ?? "png";
    return new File([file], `pasted-image.${extension}`, { type: file.type });
  });
}
