(() => {
  const worker = new Worker("./worker.js");
  const pending = new Map();
  let sequence = 0;
  let failed = false;
  const unavailable = "The browser query engine could not load. Reload the page to try again.";

  function stop() {
    failed = true;
    for (const { reject } of pending.values()) reject(Error(unavailable));
    pending.clear();
  }
  worker.onerror = stop;
  worker.onmessage = ({ data: { id, data, error, failed } }) => {
    if (failed) return stop();
    const task = pending.get(id);
    if (!task) return;
    pending.delete(id);
    if (error) task.reject(Error(error));
    else task.resolve(data);
  };

  // Draw the type graph immediately while the worker loads SQLite.
  window.browserApi = async (path, method, body) => {
    if (path === "catalog" && sequence === 0) {
      const response = await fetch("./catalog.json");
      if (response.ok) return response.json();
    }
    if (failed) throw Error(unavailable);
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, request: { path, method, body } });
    });
  };
})();
