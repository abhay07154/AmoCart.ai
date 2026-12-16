export interface Prediction {
  name: string;
  score: number;
}

interface TfTensor {
  resizeBilinear(size: [number, number], alignCorners?: boolean): TfTensor;
  toFloat(): TfTensor;
  div(n: number): TfTensor;
  sub(n: number): TfTensor;
  expandDims(): TfTensor;
  data(): Promise<Float32Array>;
  dispose(): void;
}

interface TfModel {
  predict(x: TfTensor): TfTensor;
}

interface TfGlobal {
  ready(): Promise<void>;
  setBackend(name: string): Promise<boolean>;
  browser: { fromPixels(canvas: HTMLCanvasElement): TfTensor };
  loadLayersModel(path: string): Promise<TfModel>;
  tidy<T>(fn: () => T): T;
}

declare global {
  interface Window {
    tf?: TfGlobal;
  }
}

let scriptPromise: Promise<TfGlobal> | undefined;
let modelPromise: Promise<{ model: TfModel; labels: string[] }> | undefined;
const predictionCache = new Map<string, Prediction[]>();
const MAX_CACHE_ENTRIES = 24;

function fingerprintPixels(pixels: Uint8ClampedArray): string {
  const step = Math.max(4, Math.floor(pixels.length / 256) & ~3);
  let h1 = 2166136261;
  let h2 = 5381;
  for (let i = 0; i < pixels.length; i += step) {
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    h1 = Math.imul(h1 ^ r ^ (g << 8) ^ (b << 16), 16777619);
    h2 = ((h2 << 5) + h2 + r + g + b) | 0;
  }
  return `${pixels.length}:${h1 >>> 0}:${h2 >>> 0}`;
}

function ensureTfScript(): Promise<TfGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Classifier runs only in the browser."));
  }
  if (window.tf) return Promise.resolve(window.tf);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<TfGlobal>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="/static/model/tf.min.js"]');
    if (existing && window.tf) {
      resolve(window.tf);
      return;
    }
    const script = document.createElement("script");
    script.src = "/static/model/tf.min.js";
    script.async = true;
    script.onload = () => {
      if (window.tf) resolve(window.tf);
      else {
        scriptPromise = undefined;
        reject(new Error("TensorFlow runtime did not initialize."));
      }
    };
    script.onerror = () => {
      scriptPromise = undefined;
      reject(new Error("Could not load local vision model runtime."));
    };
    document.head.append(script);
  });
  return scriptPromise;
}

async function loadModel() {
  const tf = await ensureTfScript();
  // Prefer GPU WebGL backend (~20-40ms vs ~900ms on main-thread CPU); gracefully fall back to CPU.
  try {
    const ok = await tf.setBackend("webgl");
    if (!ok) await tf.setBackend("cpu");
  } catch {
    await tf.setBackend("cpu");
  }
  await tf.ready();
  const labelsRes = await fetch("/static/model/labels.json");
  if (!labelsRes.ok) throw new Error("Could not load model labels.");
  const labels = (await labelsRes.json()) as string[];
  const model = await tf.loadLayersModel("/static/model/model.json");
  return { model, labels };
}

export const LABEL_ALIASES: Record<string, string> = {
  mouse: "Computer mouse",
  notebook: "Laptop",
  lampshade: "Lamp",
};

export async function classifyCanvas(canvas: HTMLCanvasElement): Promise<Prediction[]> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let detail = 0;
  for (let i = 4; i < pixels.length; i += 4) {
    detail += Math.abs((pixels[i + 1] ?? 0) - (pixels[i - 3] ?? 0));
  }
  if ((detail * 4) / pixels.length < 1.2) return [];

  const cacheKey = fingerprintPixels(pixels);
  const cached = predictionCache.get(cacheKey);
  if (cached) return cached;

  const start = performance.now();
  const { model, labels } = await (modelPromise ??= loadModel().catch((err) => {
    modelPromise = undefined;
    throw err;
  }));

  const tf = window.tf!;
  const output = tf.tidy(() =>
    model.predict(
      tf.browser
        .fromPixels(canvas)
        .resizeBilinear([224, 224], true)
        .toFloat()
        .div(127.5)
        .sub(1)
        .expandDims()
    )
  );

  let rawValues: Float32Array;
  try {
    rawValues = await output.data();
  } finally {
    output.dispose();
  }

  const values = Array.from(rawValues);
  if (values.length !== labels.length) {
    throw new Error("Model output size does not match labels.");
  }

  const results = values
    .map((score, i) => ({ name: (labels[i] ?? "").split(",")[0] ?? "", score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (predictionCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = predictionCache.keys().next().value;
    if (oldestKey) predictionCache.delete(oldestKey);
  }
  predictionCache.set(cacheKey, results);

  try {
    performance.measure("amocart.mobilenet", {
      start,
      detail: { costINR: 0, score: results[0]?.score ?? 0 },
    });
  } catch {
    // Performance measure is optional telemetry.
  }

  return results;
}
