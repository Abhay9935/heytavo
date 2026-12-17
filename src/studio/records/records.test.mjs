import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { api, openStore } from './records.mjs';

test('manager sign-in, private list, repeat submission, conflicting decision and logout', () => {
  const initial = { login: 'manager', password: randomUUID() };
  const store = openStore(':memory:', initial);
  let cookie = '';
  const call = (action, body) => api(store, action, body ? 'POST' : 'GET', body, cookie, 'test', '/');
  try {
    assert.equal(call('requests').status, 401);
    const data = { message: 'Sample feedback', reference: randomUUID() };
    assert.equal(call('submit', data).status, 200);
    assert.equal(call('submit', data).status, 409);
    cookie = call('login', initial).cookie;
    const item = call('requests').data.items[0];
    assert.equal(item.message, data.message);
    assert.equal(call('decide', { id: item.id, state: 'accepted' }).status, 200);
    assert.equal(call('decide', { id: item.id, state: 'declined' }).status, 409);
    call('logout', {});
    assert.equal(call('requests').status, 401);
  } finally {
    store.db.close();
  }
});

test('reviewer cannot grant access and invalid requests stay out of the database', () => {
  const initial = { login: 'manager', password: randomUUID() };
  const reviewer = { login: 'helper', password: randomUUID() };
  const store = openStore(':memory:', initial);
  let cookie = '';
  const call = (action, body) => api(store, action, body ? 'POST' : 'GET', body, cookie, 'access', '/');
  try {
    assert.equal(call('submit', { message: ' ', reference: randomUUID() }).status, 400);
    assert.equal(call('decide', { id: 1, state: 'accepted' }).status, 401);
    cookie = call('login', initial).cookie;
    assert.equal(call('reviewer', reviewer).status, 200);
    cookie = call('login', reviewer).cookie;
    assert.equal(call('reviewer', { ...reviewer, login: 'another' }).status, 403);
    assert.equal(call('requests').data.items.length, 0);
  } finally {
    store.db.close();
  }
});
