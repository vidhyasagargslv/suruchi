import { maxReportPage } from "./contracts.ts";

// Bound concurrent reads, preserve the server's page order and cancel on navigation.
export async function collect<T, R>(items: T[], signal: AbortSignal, load: (item: T) => Promise<R>) {
  const out = new Array<R>(items.length);
  let next = 0;
  let failed = false;
  await Promise.all(
    Array.from({ length: Math.min(4, items.length) }, async () => {
      while (!failed && next < items.length) {
        signal.throwIfAborted();
        const i = next++;
        try {
          out[i] = await load(items[i]);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    }),
  );
  return out;
}
export function rest(count: number, size: number) {
  const pages = Math.ceil(count / size);
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(size) || size < 1 || pages > maxReportPage) throw new Error("Narrow the report before exporting.");
  return Array.from({ length: Math.max(0, pages - 1) }, (_, i) => i + 2);
}
