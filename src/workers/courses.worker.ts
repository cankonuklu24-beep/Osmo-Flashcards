/// <reference lib="webworker" />
import { preloadCourses, type PreloadRequest } from '../lib/coursePreload';

self.onmessage = async (e: MessageEvent<PreloadRequest>) => {
  try {
    const result = await preloadCourses(e.data);
    (self as unknown as Worker).postMessage(result);
  } catch (err) {
    (self as unknown as Worker).postMessage({ error: String(err) });
  }
};
