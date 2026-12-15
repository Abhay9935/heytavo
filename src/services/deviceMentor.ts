export interface DeviceQuestion {
  instructions: string;
  context: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  question: string;
}

export class DeviceMentor {
  private worker?: Worker;

  close() {
    this.worker?.terminate();
    this.worker = undefined;
  }

  ask(input: DeviceQuestion, signal: AbortSignal, progress: (status: string) => void) {
    return new Promise<string>((resolve, reject) => {
      signal.throwIfAborted();
      const worker = this.worker ??= new Worker(new URL('./deviceMentor.worker.ts', import.meta.url), { type: 'module' });
      const close = () => this.close();
      const timeout = setTimeout(() => finish(), 10 * 60_000);
      function cancel() { finish(); }
      function finish(answer?: string) {
        clearTimeout(timeout);
        worker.onerror = worker.onmessageerror = worker.onmessage = null;
        if (!answer) close();
        signal.removeEventListener('abort', cancel);
        if (answer) resolve(answer);
        else reject(new Error('Device generation stopped.'));
      }
      signal.addEventListener('abort', cancel, { once: true });
      worker.onerror = () => finish();
      worker.onmessageerror = () => finish();
      worker.onmessage = ({ data }) => {
        if (data.status) progress(data.status);
        else finish(data.answer);
      };
      progress('Loading Qwen on this device…');
      worker.postMessage(input);
    });
  }
}
