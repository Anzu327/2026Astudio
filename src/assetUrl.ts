declare global {
  interface Window {
    __carapaceAssets?: Record<string, string>;
  }
}

export function assetUrl(file: string) {
  return window.__carapaceAssets?.[`/assets/${file}`] ?? `${import.meta.env.BASE_URL}assets/${file}`;
}
