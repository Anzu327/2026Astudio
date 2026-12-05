// MediaPipe falls back to self.import in module workers.
const runtime = self as unknown as {
  custom_dbg: (message: string) => void;
  import: (url: string) => Promise<void>;
  ModuleFactory: unknown;
};
const factories = new Map<string, unknown>();
runtime.custom_dbg = (message) => console.debug(message);
runtime.import = async (url) => {
  await import(/* @vite-ignore */ url);
  if (factories.has(url)) runtime.ModuleFactory = factories.get(url);
  else factories.set(url, runtime.ModuleFactory);
};
