import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function worker() {
  const handlers = {};
  const stores = new Map();
  const requests = [];
  const base = 'https://example.test/reviewer/';
  const shell = new Response('<!doctype html><div id="root"></div>', { headers: { 'Content-Type': 'text/html' } });
  const urls = new Map([
    [base, shell],
    [base + 'index.html', shell],
    [base + 'assets/app.js', new Response('console.log("app")', { headers: { 'Content-Type': 'text/javascript' } })],
    [base + 'data/manifest.json', Response.json({ sets: [] })],
  ]);
  const key = (request) => typeof request === 'string' ? new URL(request, base).href : request.url;
  const network = async (request) => {
    const url = key(request); requests.push(url);
    if (!urls.has(url)) throw new Error('Offline');
    return urls.get(url).clone();
  };
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        match: async (request) => store.get(key(request))?.clone(),
        put: async (request, response) => { store.set(key(request), response.clone()); },
        addAll: async (paths) => { for (const path of paths) store.set(key(path), await network(path)); },
      };
    },
  };
  const source = fs.readFileSync(new URL('../service-worker.template.js', import.meta.url), 'utf8')
    .replace('__VERSION__', 'test').replace('__PRECACHE__', JSON.stringify(['./', 'index.html', 'assets/app.js']));
  vm.runInNewContext(source, {
    self: { registration: { scope: base }, addEventListener: (name, handler) => { handlers[name] = handler; }, skipWaiting: async () => {}, clients: { claim: async () => {} } },
    caches, fetch: network, URL, Response, Request, AbortController, setTimeout, clearTimeout,
  });
  async function lifecycle(type) {
    const promises = [];
    handlers[type]({ waitUntil: (promise) => promises.push(promise) });
    await Promise.all(promises);
  }
  async function request(request) {
    let response;
    handlers.fetch({ request, respondWith: (promise) => { response = promise; } });
    return response;
  }
  return { base, urls, caches, stores, requests, lifecycle, request };
}

test('worker installation caches only the shell', async () => {
  const w = worker();
  await w.lifecycle('install');
  assert.equal(w.requests.some((url) => url.includes('/data/')), false);
});

test('navigation falls back to the cached shell when offline', async () => {
  const w = worker();
  await w.lifecycle('install');
  w.urls.clear();
  const response = await w.request({ url: w.base, method: 'GET', mode: 'navigate' });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /id="root"/);
});

test('shell assets remain available offline', async () => {
  const w = worker();
  await w.lifecycle('install');
  const asset = w.base + 'assets/app.js';
  w.urls.delete(asset);
  const response = await w.request(new Request(asset));
  assert.match(await response.text(), /console\.log/);
});

test('question data is never cached for offline use', async () => {
  const w = worker();
  await w.lifecycle('install');
  const catalog = w.base + 'data/manifest.json';
  const online = await w.request(new Request(catalog));
  assert.equal(online.status, 200);
  w.urls.delete(catalog);
  await assert.rejects(() => w.request(new Request(catalog)));
  for (const store of w.stores.values()) assert.equal(store.has(catalog), false);
});

test('activation removes old app caches but leaves other apps alone', async () => {
  const w = worker();
  await w.lifecycle('install');
  const shell = [...w.stores.keys()][0];
  const prefix = shell.slice(0, shell.lastIndexOf('shell-'));
  await w.caches.open(prefix + 'shell-old');
  await w.caches.open(prefix + 'set-A-EN-previous');
  await w.caches.open(prefix + 'runtime');
  await w.caches.open(prefix + 'metadata');
  await w.caches.open('another-app-cache');
  await w.lifecycle('activate');
  assert.equal(w.stores.has(prefix + 'shell-old'), false);
  assert.equal(w.stores.has(prefix + 'set-A-EN-previous'), false);
  assert.equal(w.stores.has(prefix + 'runtime'), false);
  assert.equal(w.stores.has(prefix + 'metadata'), false);
  assert.equal(w.stores.has(shell), true);
  assert.equal(w.stores.has('another-app-cache'), true);
});
