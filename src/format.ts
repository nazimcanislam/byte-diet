import { getActiveLocale, t } from "./i18n";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx++;
  }
  return `${value.toFixed(2)} ${units[unitIdx]}`;
}

export function formatUnixTime(secs: number | null): string {
  if (!secs) return t().unknown;
  return new Date(secs * 1000).toLocaleString(getActiveLocale());
}

export function formatBitrate(bps: number | null): string {
  if (!bps) return "-";
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  return `${(bps / 1_000).toFixed(0)} kbps`;
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function getRelativeFolder(fullPath: string, rootFolder: string): string {
  const normalizedRoot = rootFolder.replace(/[\\/]+$/, "");
  if (fullPath.startsWith(normalizedRoot)) {
    const rest = fullPath.slice(normalizedRoot.length).replace(/^[\\/]+/, "");
    const idx = Math.max(rest.lastIndexOf("\\"), rest.lastIndexOf("/"));
    return idx > 0 ? rest.slice(0, idx) : t().rootFolder;
  }
  return fullPath;
}
