import type { evaluateRegex, RequestData } from "./textTools";

export function runRegex(
  request: RequestData,
  setResult: (value: ReturnType<typeof evaluateRegex>) => void,
  setStatus: (message: string) => void,
) {
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    worker?.terminate();
    clearTimeout(timer);
  };
  try {
    worker = new Worker(new URL("./textWorker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) setStatus(data.error);
      else setResult(data);
    };
    worker.onerror = () => {
      stop();
      setStatus("Unable to run this expression.");
    };
    timer = setTimeout(() => {
      stop();
      setStatus("Expression timed out after 2 seconds. Simplify the pattern.");
    }, 2000);
    worker.postMessage(request);
  } catch (e) {
    stop();
    setStatus(String(e));
  }
  return stop;
}
