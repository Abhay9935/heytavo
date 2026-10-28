import React from "react";

export function SandboxPreview({
  html,
  css,
  source,
  width,
}: {
  html: string;
  css: string;
  source: string;
  width: string;
}) {
  // Remount on edits, matching srcDoc's previous reset behavior, without granting
  // user code the app origin or relaxing the application's script policy.
  return (
    <iframe
      key={JSON.stringify([html, css, source])}
      title="Local Vibe Workspace preview"
      sandbox="allow-scripts"
      src="/sandbox/preview.html"
      onLoad={(event) =>
        event.currentTarget.contentWindow?.postMessage(
          { kind: "preview", html, css, source },
          "*",
        )
      }
      style={{
        width,
        maxWidth: "100%",
        height: "520px",
        margin: "0 auto",
        display: "block",
        border: "0",
        borderRadius: "16px",
        background: "white",
      }}
    />
  );
}
