let initialized = false;
addEventListener("message", (event) => {
  if (initialized || event.source !== parent || event.data?.kind !== "preview")
    return;
  const { html, css, source } = event.data;
  if (
    ![html, css, source].every(
      (value) => typeof value === "string" && value.length <= 500000,
    )
  )
    return;
  initialized = true;
  // Parsed scripts remain inert. Only the explicit script.js file executes via
  // a blob under this frame's isolated-origin policy, never in the main app.
  const parsed = new DOMParser().parseFromString(html, "text/html");
  for (const node of parsed.querySelectorAll(
    "script,base,meta,iframe,object,embed",
  ))
    node.remove();
  document.body.replaceChildren(...parsed.body.childNodes);
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  const script = document.createElement("script");
  const url = URL.createObjectURL(
    new Blob([source], { type: "text/javascript" }),
  );
  script.src = url;
  script.onload = script.onerror = () => URL.revokeObjectURL(url);
  document.body.append(script);
});
