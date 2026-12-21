// Runs exclusively in the opaque-origin draft frame. Never forward input values,
// request bodies, credentials or response text to the Studio host.
(() => {
  const { id, mode, steps, expected, offline } = JSON.parse(document.currentScript.dataset.run);
  const send = (event) => parent.postMessage({ studio: id, ...event }, '*');
  const started = performance.now();
  const errors = [];
  const routes = new Set();
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const controls = 'button, a[href], input, select, textarea, [role="button"], summary';
  const visible = (el) =>
    !el.matches(':disabled, [type=hidden], [type=file], [type=password]') &&
    el.getClientRects().length &&
    getComputedStyle(el).visibility !== 'hidden';
  // Observe only direct user-action listener registrations in the inspector.
  // Engines without a sourceURL in their stacks fall back to selector matching.
  const listeners = new WeakMap();
  if (mode === 'inspect') {
    const register = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, ...args) {
      if (this instanceof Element && ['click', 'submit', 'change', 'input'].includes(type)) {
        const match = new Error().stack?.match(/studio-script\.js:(\d+):\d+/);
        if (match) listeners.set(this, Number(match[1]));
      }
      return register.call(this, type, ...args);
    };
  }
  function describe(el) {
    const tag = el.localName;
    return {
      tag,
      handler: listeners.get(el) || listeners.get(el.closest('form')),
      id: el.id.slice(0, 96),
      classes: Array.from(el.classList)
        .slice(0, 8)
        .map((c) => c.slice(0, 64)),
      ordinal: Array.from(document.getElementsByTagName(tag)).indexOf(el),
      label: (
        el.getAttribute('aria-label') ||
        el.labels?.[0]?.innerText ||
        el.innerText ||
        el.getAttribute('placeholder') ||
        el.name ||
        el.id ||
        tag
      )
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 80),
      form: el.closest('form')?.id || '',
      action: el.matches(
        'input:not([type=radio],[type=checkbox],[type=button],[type=submit],[type=reset]),textarea,select',
      )
        ? 'fill'
        : 'click',
    };
  }
  const available = () => [...document.querySelectorAll(controls)].filter(visible).slice(0, 40);
  // allow-forms enables constraint validation and submit handlers. Both this listener
  // and the document CSP (form-action 'none') prevent network submissions.
  document.addEventListener('submit', (e) => e.preventDefault(), true);
  function report(message) {
    errors.push(message);
    if (mode === 'view' && document.body) {
      const warning = document.createElement('pre');
      warning.textContent = 'Runtime error · ' + message;
      document.body.prepend(warning);
    }
  }
  addEventListener('error', (e) => report(String(e.message || 'Resource error').slice(0, 160)));
  addEventListener('unhandledrejection', () => report('Unhandled promise rejection'));
  if (mode === 'inspect') document.addEventListener('submit', (e) => e.stopImmediatePropagation(), true);
  if (mode === 'view') return;
  if (offline) Object.defineProperty(navigator, 'onLine', { value: false });
  window.fetch = function (input, init) {
    try {
      const url = new URL(input.url || input, 'https://draft.invalid/');
      routes.add((init?.method || input.method || 'GET').toUpperCase() + ' ' + url.pathname.slice(0, 120));
    } catch {}
    if (offline) return Promise.reject(new TypeError('Simulated offline request'));
    return Promise.reject(new TypeError('Network calls are disabled in the preview'));
  };
  function highlight(el) {
    el.scrollIntoView({ block: 'nearest' });
    if (el.animate)
      el.animate([{ outline: '3px solid #528aff' }, { outline: '3px solid transparent' }], { duration: 650 });
  }
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest(controls) || e.target;
      if (el.closest('a[href]') && !el.closest('a').getAttribute('href').startsWith('#')) e.preventDefault();
      if (mode !== 'inspect') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      highlight(el);
      send({ type: 'inspect', element: describe(el) });
    },
    true,
  );
  function fill(el) {
    if (el.localName === 'select') {
      const option = [...el.options].find((o) => !o.disabled && o.value && !o.selected);
      if (option) el.value = option.value;
    } else {
      const examples = {
        email: 'sam@example.invalid',
        number: el.min || '2',
        date: '2030-01-21',
        time: '10:00',
        tel: '5550101',
        url: 'https://example.invalid',
      };
      el.value = examples[el.type] || 'Sample request';
    }
    for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  }
  function signature() {
    return (
      document.body.innerText +
      location.hash +
      [...document.querySelectorAll(controls)]
        .slice(0, 80)
        .map((el) => [
          el.disabled,
          el.checked,
          el.getAttribute('aria-expanded'),
          el.getAttribute('aria-pressed'),
          el.className,
        ])
        .join('|')
    );
  }
  addEventListener('load', async () => {
    await wait(90);
    const targets = available();
    send({
      type: 'ready',
      elements: targets.map(describe),
      nodes: document.getElementsByTagName('*').length,
      ms: Math.round(performance.now() - started),
    });
    if (mode !== 'run') return;
    if (offline) dispatchEvent(new Event('offline'));
    let clicked = false,
      changed = false,
      problem = '';
    const initial = document.body.innerText;
    const initialLabels = targets.map((el) => describe(el).label);
    const begin = performance.now();
    for (const [i, step] of steps.entries()) {
      const el = targets[step.index];
      if (!el || !el.isConnected || !visible(el) || initialLabels[step.index] !== step.label) {
        problem = 'The target changed or became unavailable. Review the selected steps.';
        break;
      }
      const info = describe(el);
      highlight(el);
      const before = signature();
      const start = performance.now();
      if (info.action === 'fill') fill(el);
      else {
        clicked = true;
        el.click();
      }
      await wait(300);
      const delta = before !== signature();
      if (info.action === 'click' && delta) changed = true;
      send({
        type: 'step',
        index: i,
        element: info,
        changed: delta,
        ms: Math.round(performance.now() - start),
      });
      if (errors.length) break;
    }
    await wait(250);
    const matched = !!expected && document.body.innerText.includes(expected);
    const existed = matched && initial.includes(expected);
    if (errors.length) problem = errors[0];
    else if (!problem && expected && !matched) problem = 'Expected text did not appear.';
    else if (!problem && expected && existed)
      problem = 'Expected text was already present. Choose a more specific result.';
    else if (!problem && !expected && !changed)
      problem = clicked
        ? 'No visible response detected. Check the handler or set an expected result.'
        : 'No click selected. Add a button to check the result.';
    send({
      type: 'result',
      problem,
      routes: [...routes].slice(0, 10),
      ms: Math.round(performance.now() - begin),
    });
  });
})();
