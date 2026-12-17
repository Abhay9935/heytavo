const el = (id) => document.getElementById(id);
const status = (message) => {
  el('result').textContent = message;
};
const config = await fetch('config.json').then((response) => response.json());
document.title = el('brand').textContent = config.title;
el('heading').textContent = config.heading;
el('label').textContent = config.label;

function lock() {
  if (parent !== window) parent.postMessage('studio-locked', location.origin);
  el('login').hidden = false;
  el('inbox').hidden = true;
  el('items').replaceChildren();
  el('reviewer').reset();
}
async function request(action, body) {
  const response = await fetch(
    'api/' + action,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {},
  );
  if (response.status === 401) lock();
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}
async function refresh() {
  const { role, items } = await request('requests');
  el('login').hidden = true;
  el('inbox').hidden = false;
  el('manager').hidden = role !== 'manager';
  el('items').textContent = items.length ? '' : 'No requests yet.';
  for (const item of items) {
    const card = document.createElement('article');
    card.textContent = '#' + item.id + ' · ' + item.state + ' · ' + item.created + ' UTC';
    const p = document.createElement('p');
    p.textContent = item.message;
    card.append(p);
    if (item.state === 'pending')
      for (const state of ['accepted', 'declined']) {
        const button = document.createElement('button');
        button.textContent = state === 'accepted' ? 'Accept' : 'Decline';
        button.onclick = () =>
          perform(async () => {
            await request('decide', { id: item.id, state });
            await refresh();
            status('Decision saved.');
          });
        card.append(button);
      }
    el('items').append(card);
  }
}
async function perform(action) {
  status('Working…');
  try {
    await action();
  } catch (error) {
    status(error.message);
  }
}
let reference = crypto.randomUUID();
el('message').oninput = () => {
  reference = crypto.randomUUID();
};
for (const id of ['login', 'reviewer', 'submit']) {
  const form = el(id);
  form.onsubmit = (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    perform(async () => {
      await request(
        id,
        id === 'submit'
          ? { message: el('message').value, reference }
          : Object.fromEntries(new FormData(form)),
      );
      form.reset();
      reference = crypto.randomUUID();
      if (id === 'login') await refresh();
      status(id === 'login' ? 'Signed in.' : id === 'submit' ? 'Request received.' : 'Reviewer created.');
    }).finally(() => {
      button.disabled = false;
    });
  };
}
el('refresh').onclick = () =>
  perform(async () => {
    await refresh();
    status('Records refreshed.');
  });
el('logout').onclick = () =>
  perform(async () => {
    lock();
    await request('logout', {});
    status('Signed out.');
  });
