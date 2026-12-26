// Keep the Python interpreter and each visitor's preview inside this tab.
importScripts("./runtime/pyodide.js");

async function start() {
  const [py, response] = await Promise.all([
    loadPyodide({
      indexURL: new URL("./runtime/", self.location.href).href,
      packages: ["sqlite3", "pydecimal"],
    }),
    fetch("./model.zip"),
  ]);
  if (!response.ok) throw Error("Could not load the workforce model.");
  py.unpackArchive(await response.arrayBuffer(), "zip");
  py.runPython("from api import request_json");
  return py.globals.get("request_json");
}

const ready = start();
ready.catch((error) => {
  console.error(error);
  self.postMessage({ failed: true });
});
self.onmessage = async ({ data: { id, request } }) => {
  try {
    const call = await ready;
    const result = JSON.parse(call(JSON.stringify(request)));
    self.postMessage({ id, ...result });
  } catch (error) {
    console.error(error);
    self.postMessage({ id, error: "The local query failed. Reload the demo to retry." });
  }
};
