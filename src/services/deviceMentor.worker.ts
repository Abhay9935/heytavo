import { env, pipeline, TextStreamer } from '@huggingface/transformers';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import mjs from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import type { DeviceQuestion } from './deviceMentor';

// Only the public model files come from Hugging Face. The runtime and its
// module loader ship with our own build. No text is placed in fetch URLs.
env.allowLocalModels = false;
const runtime = env.backends.onnx.wasm;
if (!runtime) throw new Error('WebAssembly is unavailable.');
runtime.wasmPaths = {
  wasm: new URL(wasm, self.location.href).href,
  mjs: new URL(mjs, self.location.href).href,
};
runtime.numThreads = 1;

function load() {
  let percent = -1;
  return pipeline('text-generation', 'onnx-community/Qwen2.5-Coder-0.5B-Instruct', {
    revision: '604bb1988ff789d5024d589c63cf9ae81c0c8ab5',
    device: 'wasm',
    dtype: 'q8',
    progress_callback: event => {
      if (event.status !== 'progress' || !event.file.endsWith('.onnx')) return;
      const next = Math.floor(event.progress);
      if (Number.isFinite(next) && percent !== next) {
        percent = next;
        self.postMessage({ status: next === 100 ? 'Preparing the model…' : `Loading the model · ${next}%` });
      }
    },
  });
}

let generator: ReturnType<typeof load> | undefined;
self.onmessage = async ({ data }: MessageEvent<DeviceQuestion>) => {
  try {
    const generate = await (generator ??= load());
    let partial = '';
    const streamer = new TextStreamer(generate.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (text: string) => {
        partial += text;
        if (partial.trim()) self.postMessage({ status: partial });
      },
    });
    self.postMessage({ status: 'Writing an answer on this device…' });
    const reply = await generate([
      { role: 'system', content: 'You are a coding mentor. ' + data.instructions +
        ' Never claim to have run checks or edited files. Project context: ' + data.context },
      ...data.history,
      { role: 'user', content: data.question },
    ], { max_new_tokens: 256, do_sample: false, streamer });
    const content = reply[0]?.generated_text.at(-1)?.content;
    const answer = typeof content === 'string' && content.trim();
    if (!answer) throw new Error('Empty answer');
    self.postMessage({ answer });
  } catch {
    self.postMessage({ failed: true });
  }
};
