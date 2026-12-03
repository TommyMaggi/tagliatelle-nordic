// Which steps of a running audit are really finished, for the animation on /demo. In memory only.
// On globalThis because Next.js gives each API route its own copy of a module.
export type Step = "snapshot" | "today" | "context" | "diff";

const store = globalThis as typeof globalThis & { asItWasProgress?: Map<string, Set<Step>> };
const running = (store.asItWasProgress ??= new Map());
const key = (url: string, acquiredAt: string) => `${url} ${acquiredAt}`;

export function startProgress(url: string, acquiredAt: string) {
  const k = key(url, acquiredAt);
  const done = new Set<Step>();
  running.set(k, done);
  return {
    done: (step: Step) => void done.add(step),
    end: () => void (running.get(k) === done && running.delete(k)),
  };
}

export const getProgress = (url: string, acquiredAt: string): Step[] => [...(running.get(key(url, acquiredAt)) ?? [])];
