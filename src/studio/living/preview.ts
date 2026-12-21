import type { DraftFile } from '../files';
import { source, type Run } from './trace';
import probe from './probe.js?raw';

export function preview(
  files: DraftFile[],
  mode: 'inspect' | 'run' | 'discover' | 'view',
  id: string,
  run?: Run,
  inbox = false,
) {
  const nonce = document.querySelector<HTMLMetaElement>('meta[name="devmentor-csp-nonce"]')?.content || '';
  const data = JSON.stringify({ id, mode, ...run })
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');
  const script = source(files, 'script.js').replace(/<\/script/gi, '<\\/script');
  const css = source(files, inbox ? 'style.css' : 'styles.css').replace(/<\/style/gi, '<\\/style');
  let markup = source(files, 'index.html');
  if (inbox) {
    const config = JSON.parse(source(files, 'config.json'));
    const safe = (value: string) =>
      value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    markup = markup
      .slice(markup.indexOf('<main>'), markup.indexOf('</main>') + 7)
      .replace('id="brand">', () => 'id="brand">' + safe(config.title))
      .replace('id="heading">', () => 'id="heading">' + safe(config.heading))
      .replace('id="label">', () => 'id="label">' + safe(config.label))
      .replace('id="inbox" hidden', 'id="inbox"')
      .replace('id="manager" hidden', 'id="manager" open')
      .replace(
        '<div id="items"></div>',
        '<div id="items"><button>Accept</button><button>Decline</button></div>',
      );
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; form-action 'none'; base-uri 'none'">
    <script nonce="${nonce}" data-run="${data}">${probe}</script><style>${css}</style></head>
    <body>${markup}<script nonce="${nonce}">${script}
//# sourceURL=studio-script.js
</script></body></html>`;
}
