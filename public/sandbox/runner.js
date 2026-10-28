// Public bootstrap only. The embedding iframe omits allow-same-origin and the
// HTTP CSP denies network, frames, forms and storage-bearing origin privileges.
let initialized = false;
addEventListener("message", (event) => {
  if (
    initialized ||
    event.source !== parent ||
    event.data?.kind !== "practice" ||
    !event.ports[0]
  )
    return;
  initialized = true;
  const port = event.ports[0];
  const { source, tests } = event.data;
  if (
    typeof source !== "string" ||
    source.length > 120000 ||
    !Array.isArray(tests) ||
    tests.length > 100
  ) {
    port.postMessage({ type: "error", message: "Invalid practice payload." });
    return;
  }
  let worker;
  let url;
  try {
    url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = (message) => {
      port.postMessage({ type: "message", data: message.data });
      worker.terminate();
      URL.revokeObjectURL(url);
    };
    worker.onerror = (error) => {
      port.postMessage({
        type: "error",
        message: error.message,
        lineno: error.lineno,
        colno: error.colno,
      });
      worker.terminate();
      URL.revokeObjectURL(url);
    };
    worker.postMessage({ tests });
  } catch {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
    port.postMessage({
      type: "error",
      message: "Could not start the isolated practice worker.",
    });
  }
});
