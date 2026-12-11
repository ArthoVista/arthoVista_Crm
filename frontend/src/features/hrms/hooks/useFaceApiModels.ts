import { useCallback, useState } from 'react';

export interface FaceDetectionOutput {
  descriptor: number[];
  landmarks68: Array<{ x: number; y: number }>;
  confidence: number;
}

interface FaceApiRuntime {
  nets: {
    tinyFaceDetector: { loadFromUri: (uri: string) => Promise<void> };
    faceLandmark68Net: { loadFromUri: (uri: string) => Promise<void> };
    faceRecognitionNet: { loadFromUri: (uri: string) => Promise<void> };
  };
  TinyFaceDetectorOptions: new (opts?: {
    inputSize?: number;
    scoreThreshold?: number;
  }) => unknown;
  detectSingleFace: (
    input: HTMLVideoElement,
    options: unknown
  ) => {
    withFaceLandmarks: () => {
      withFaceDescriptor: () => Promise<
        | {
            detection?: { score?: number };
            landmarks?: { positions?: Array<{ x: number; y: number }> };
            descriptor?: Float32Array | number[];
          }
        | undefined
      >;
    };
  };
}

const LOCAL_FACE_API_SRC = '/face-api/face-api.js';
const CDN_FACE_API_SRC =
  'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.14/dist/face-api.js';

let cachedRuntimePromise: Promise<FaceApiRuntime> | null = null;
let cachedRuntimeInstance: FaceApiRuntime | null = null;

async function loadScriptTag(src: string): Promise<void> {
  const win = window as unknown as { faceapi?: FaceApiRuntime };
  if (win.faceapi) return;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-hrms-faceapi="${src}"]`
    );
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.hrmsFaceapi = src;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error(`Unable to load face-api runtime from ${src}`));
    };
    document.head.appendChild(script);
  });
}

async function initFaceApi(): Promise<FaceApiRuntime> {
  if (!cachedRuntimePromise) {
    cachedRuntimePromise = (async () => {
      const globalWin = window as unknown as { faceapi?: FaceApiRuntime };
      if (!globalWin.faceapi) {
        try {
          await loadScriptTag(LOCAL_FACE_API_SRC);
        } catch {
          await loadScriptTag(CDN_FACE_API_SRC);
        }
      }
      const faceapi = globalWin.faceapi;
      if (!faceapi) {
        throw new Error('Face recognition library failed to initialize.');
      }

      const modelUri = '/models';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(modelUri),
        faceapi.nets.faceLandmark68Net.loadFromUri(modelUri),
        faceapi.nets.faceRecognitionNet.loadFromUri(modelUri),
      ]);
      cachedRuntimeInstance = faceapi;
      return faceapi;
    })().catch((err) => {
      cachedRuntimePromise = null;
      cachedRuntimeInstance = null;
      throw err;
    });
  }
  return cachedRuntimePromise;
}

export function useFaceApiModels() {
  const [modelsReady, setModelsReady] = useState(Boolean(cachedRuntimeInstance));
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const ensureModelsLoaded = useCallback(async (): Promise<FaceApiRuntime | null> => {
    if (cachedRuntimeInstance) {
      setModelsReady(true);
      return cachedRuntimeInstance;
    }
    setLoadingModels(true);
    setModelError(null);
    try {
      const api = await initFaceApi();
      setModelsReady(true);
      return api;
    } catch (err) {
      setModelError(
        err instanceof Error ? err.message : 'Unable to load face recognition models.'
      );
      return null;
    } finally {
      setLoadingModels(false);
    }
  }, []);

  const detectSingleFace = useCallback(
    async (videoEl: HTMLVideoElement): Promise<FaceDetectionOutput | null> => {
      const api = await ensureModelsLoaded();
      if (!api || videoEl.readyState < 2 || videoEl.videoWidth === 0) return null;

      const options = new api.TinyFaceDetectorOptions({
        inputSize: 224,
        scoreThreshold: 0.45,
      });

      const res = await api
        .detectSingleFace(videoEl, options)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!res?.descriptor) return null;
      const descriptor = Array.from(res.descriptor);
      if (descriptor.length !== 128) return null;

      return {
        descriptor,
        landmarks68: res.landmarks?.positions ?? [],
        confidence: res.detection?.score ?? 0.9,
      };
    },
    [ensureModelsLoaded]
  );

  return {
    modelsReady,
    loadingModels,
    modelError,
    ensureModelsLoaded,
    detectSingleFace,
  };
}
