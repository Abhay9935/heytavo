import { PromptRefiner } from "../ai/GeminiTools";
import React, { useState } from "react";
import { Copy } from "lucide-react";
import type { GuidePrompt } from "../../project/implementationGuide";
import { copyTextSafely } from "../../utils/copyText";
export function GuidePromptCard({ prompt }: { prompt: GuidePrompt }) {
  const [status, setStatus] = useState("");
  return (
    <details className="implementation-prompt">
      <summary>
        {prompt.title} · {prompt.tool}
      </summary>
      <p>
        Open {prompt.tool}, review the context, then paste this brief. Check the
        tool’s current plan and capabilities.
      </p>
      <button
        type="button"
        onClick={async () =>
          setStatus(
            (await copyTextSafely(prompt.text))
              ? "Prompt copied."
              : "Copy is unavailable. Select and copy the prompt below.",
          )
        }
      >
        <Copy size={16} aria-hidden="true" /> Copy AI prompt
      </button>
      <span role="status">{status}</span>
      <PromptRefiner draft={prompt.text} />
      <pre className="product-code" tabIndex={0}>
        {prompt.text}
      </pre>
    </details>
  );
}
