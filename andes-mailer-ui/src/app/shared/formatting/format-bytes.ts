const KB = 1024;
const MB = KB * KB;

/** A file size as people read it, such as `180 KB` or `4.2 MB`. */
export function formatBytes(bytes: number): string {
  return bytes < MB
    ? `${Math.max(1, Math.round(bytes / KB))} KB`
    : `${Number((bytes / MB).toFixed(1))} MB`;
}
