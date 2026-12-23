import { evaluateRegex, type RequestData } from "./textTools";

self.onmessage = ({ data }: MessageEvent<RequestData>) => {
  try {
    self.postMessage(evaluateRegex(data));
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
