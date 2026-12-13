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
    const res = urls.get(url).clone();
    if (res.type === 'default') Object.defineProperty(res, 'type', { value: 'basic' });
    return res;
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
        delete: async (request) => store.delete(key(request)),
        keys: async () => [...store.keys()].map((u) => new Request(u)),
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

test('manifest.json uses network-first with offline cache fallback', async () => {
  const w = worker();
  await w.lifecycle('install');
  const catalog = w.base + 'data/manifest.json';
  const v1 = await (await w.request(new Request(catalog))).json();
  assert.deepEqual(v1, { sets: [] });

  // When online, an updated manifest is fetched and replaces the cached copy.
  const updated = { sets: [{ set: 'B-EN', file: 'sets/b-en.json', revision: 'abc' }] };
  w.urls.set(catalog, Response.json(updated));
  const v2 = await (await w.request(new Request(catalog))).json();
  assert.deepEqual(v2, updated);

  // When offline, the cached manifest is returned.
  w.urls.delete(catalog);
  const offline = await (await w.request(new Request(catalog))).json();
  assert.deepEqual(offline, updated);
});

test('versioned question sets and images are cached for offline use', async () => {
  const w = worker();
  await w.lifecycle('install');
  const setUrl = w.base + 'data/sets/b-en.json?rev=rev1';
  const imgUrl = w.base + 'data/images/road-signs/stop.svg';
  w.urls.set(setUrl, Response.json({ set: 'B-EN', questions: [] }));
  w.urls.set(imgUrl, new Response('<svg></svg>', { headers: { 'Content-Type': 'image/svg+xml' } }));

  assert.equal((await w.request(new Request(setUrl))).status, 200);
  assert.equal((await w.request(new Request(imgUrl))).status, 200);

  // Drop network responses: cache-first serves both offline.
  w.urls.delete(setUrl);
  w.urls.delete(imgUrl);
  const cachedSet = await w.request(new Request(setUrl));
  const cachedImg = await w.request(new Request(imgUrl));
  assert.deepEqual(await cachedSet.json(), { set: 'B-EN', questions: [] });
  assert.equal(await cachedImg.text(), '<svg></svg>');
});

test('activation removes old app caches and superseded set revisions', async () => {
  const w = worker();
  await w.lifecycle('install');
  const shell = [...w.stores.keys()][0];
  const prefix = shell.slice(0, shell.lastIndexOf('shell-'));
  const dataCacheName = prefix + 'data';
  const dataCache = await w.caches.open(dataCacheName);
  const activeUrl = w.base + 'data/sets/b-en.json?rev=newrev';
  const staleUrl = w.base + 'data/sets/b-en.json?rev=oldrev';
  await dataCache.put(new Request(w.base + 'data/manifest.json'), Response.json({
    sets: [{ set: 'B-EN', file: 'sets/b-en.json', revision: 'newrev' }],
  }));
  await dataCache.put(new Request(activeUrl), Response.json({ set: 'B-EN' }));
  await dataCache.put(new Request(staleUrl), Response.json({ set: 'B-EN' }));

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
  assert.equal(w.stores.has(dataCacheName), true);
  assert.equal(w.stores.has('another-app-cache'), true);
  assert.equal(w.stores.get(dataCacheName).has(activeUrl), true);
  assert.equal(w.stores.get(dataCacheName).has(staleUrl), false);
});

test('non-2xx and non-basic responses are not cached in DATA_CACHE', async () => {
  const w = worker();
  await w.lifecycle('install');
  const setErrUrl = w.base + 'data/sets/a-en.json?rev=err';
  const imgOpaqueUrl = w.base + 'data/images/road-signs/opaque.svg';
  const manifestErrUrl = w.base + 'data/manifest.json';

  w.urls.set(setErrUrl, new Response('server error', { status: 500 }));
  w.urls.set(manifestErrUrl, new Response('bad gateway', { status: 502 }));
  w.urls.set(imgOpaqueUrl, { ok: true, status: 200, type: 'opaque', clone() { return this; } });

  assert.equal((await w.request(new Request(setErrUrl))).status, 500);
  assert.equal((await w.request(new Request(manifestErrUrl))).status, 502);
  assert.equal((await w.request(new Request(imgOpaqueUrl))).type, 'opaque');

  const shell = [...w.stores.keys()][0];
  const dataStore = w.stores.get(shell.slice(0, shell.lastIndexOf('shell-')) + 'data');
  assert.equal(dataStore?.has(setErrUrl) ?? false, false);
  assert.equal(dataStore?.has(manifestErrUrl) ?? false, false);
  assert.equal(dataStore?.has(imgOpaqueUrl) ?? false, false);
});
