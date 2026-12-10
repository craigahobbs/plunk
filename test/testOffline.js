// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {strict as assert} from 'node:assert';
import {offlineRegister} from '../static/app/offline.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// The service worker's scope - where Plunk is published
const scope = 'https://example.com/plunk/';


// A mock service worker's global scope - its caches (each a map of a request's URL to its response), its fetches (by
// URL - a response is its text), and the event listeners that the service worker adds
function mockWorker() {
    const caches = new Map();
    const worker = {
        'calls': [],
        'listeners': {},
        'responses': {},
        'addEventListener': (type, listener) => {
            worker.listeners[type] = listener;
        },
        'registration': {scope},
        'clients': {'claim': () => {
            worker.calls.push(['claim']);
            return Promise.resolve();
        }},
        'skipWaiting': () => worker.calls.push(['skipWaiting']),
        'Request': class {
            constructor(url, options) {
                this.url = new URL(url, scope).href;
                this.options = options;
            }
        },
        'fetch': (request, options) => {
            const url = typeof request === 'string' ? request : request.url;
            worker.calls.push(['fetch', url, options ?? null]);
            const text = worker.responses[url] ?? null;
            return Promise.resolve({
                'ok': text !== null, 'status': text !== null ? 200 : 404, url, text, 'json': () => Promise.resolve(JSON.parse(text))
            });
        }
    };
    worker.caches = {
        'store': caches,
        'open': (name) => {
            if (!caches.has(name)) {
                caches.set(name, new Map());
            }
            const cache = caches.get(name);
            return Promise.resolve({
                'addAll': (requests) => {
                    worker.calls.push(['addAll', name, requests.map((request) => [request.url, request.options])]);
                    for (const request of requests) {
                        cache.set(request.url, `cached ${request.url}`);
                    }
                    return Promise.resolve();
                },
                'match': (request, options) => {
                    const url = (typeof request === 'string' ? request : request.url).replace(/\?.*$/, '');
                    worker.calls.push(['match', url, options]);
                    return Promise.resolve(cache.get(url));
                }
            });
        },
        'keys': () => Promise.resolve([...caches.keys()]),
        'delete': (name) => Promise.resolve(caches.delete(name))
    };
    return worker;
}


// Dispatch an event to a mock service worker - the promises that it waits until, or that it responds with
async function dispatch(worker, type, event = {}) {
    let waited = null;
    let responded = null;
    worker.listeners[type]({
        ...event,
        'waitUntil': (promise) => {
            waited = promise;
        },
        'respondWith': (promise) => {
            responded = promise;
        }
    });
    return {'waited': await waited, 'responded': await responded};
}


test('service worker', async (context) => {
    // The service worker is a classic script - its global scope is "self" (for as long as the test runs)
    const worker = mockWorker();
    globalThis.self = worker;
    context.after(() => {
        delete globalThis.self;
    });
    await import('../static/sw.js');
    assert.deepEqual(Object.keys(worker.listeners), ['install', 'activate', 'fetch', 'message']);

    // "make app" writes the version - the published files' (see the Makefile)
    assert.match(readFileSync('static/sw.js', 'utf8'), /\nconst version = 'development';\n/);

    // Installed - the version's files are stored, fetched from the server
    worker.responses['precache.json'] = JSON.stringify(['index.html', 'app/app.js']);
    await dispatch(worker, 'install');
    assert.deepEqual(worker.calls, [
        ['fetch', 'precache.json', {'cache': 'no-cache'}],
        ['addAll', 'plunk-development', [[`${scope}index.html`, {'cache': 'reload'}], [`${scope}app/app.js`, {'cache': 'reload'}]]]
    ]);

    // A version that has no list of files isn't installed
    delete worker.responses['precache.json'];
    await assert.rejects(dispatch(worker, 'install'), {'message': 'Plunk\'s list of files could not be fetched (404)'});

    // Activated - the other versions' files are deleted (not another's cache's), and it controls the pages
    worker.calls.splice(0);
    worker.caches.store.set('plunk-old', new Map());
    worker.caches.store.set('other', new Map());
    await dispatch(worker, 'activate');
    assert.deepEqual([...worker.caches.store.keys()], ['plunk-development', 'other']);
    assert.deepEqual(worker.calls, [['claim']]);

    // A request for one of Plunk's files is answered from the cache - its page is its "index.html"
    const fetched = async (url, method = 'GET') => (await dispatch(worker, 'fetch', {'request': {url, method}})).responded;
    assert.equal(await fetched(`${scope}app/app.js`), `cached ${scope}app/app.js`);
    assert.equal(await fetched(scope), `cached ${scope}index.html`);
    assert.equal(await fetched(`${scope}?fbclid=1#view=library`), `cached ${scope}index.html`);
    assert.equal(await fetched(`${scope}index.html`), `cached ${scope}index.html`);

    // A file that isn't stored is the network's - and so is anything that isn't Plunk's, or isn't a GET
    worker.calls.splice(0);
    Object.assign(worker.responses, {[`${scope}data/other.md`]: 'Other'});
    assert.equal((await fetched(`${scope}data/other.md`)).text, 'Other');
    assert.deepEqual(worker.calls.at(-1), ['fetch', `${scope}data/other.md`, null]);
    assert.equal(await fetched('https://example.com/album.md'), null);
    assert.equal(await fetched(`${scope}index.html`, 'POST'), null);

    // A page's "update" message - the waiting version takes control
    worker.calls.splice(0);
    await dispatch(worker, 'message', {'data': 'other'});
    await dispatch(worker, 'message', {'data': 'update'});
    assert.deepEqual(worker.calls, [['skipWaiting']]);
});


// A mock window for registering the service worker - its service worker container (whose registration has a waiting
// worker, or doesn't), its document, and its location. Its "calls" are what's done.
function mockWindow({hasServiceWorker = true, registers = true, controller = null, waiting = null, updates = true} = {}) {
    const calls = [];
    const listeners = {};
    const listen = (name) => (type, listener) => {
        listeners[`${name}.${type}`] = listener;
    };
    const registration = {
        waiting,
        'installing': null,
        'addEventListener': listen('registration'),
        'update': () => {
            calls.push(['update']);
            return updates ? Promise.resolve() : Promise.reject(new Error('Offline'));
        }
    };
    const window = {
        calls,
        listeners,
        registration,
        'navigator': hasServiceWorker ? {'serviceWorker': {
            controller,
            'addEventListener': listen('serviceWorker'),
            'register': (url, options) => {
                calls.push(['register', url, options]);
                return registers ? Promise.resolve(registration) : Promise.reject(new Error('Not registered'));
            }
        }} : {},
        'document': {'visibilityState': 'visible', 'addEventListener': listen('document')},
        'location': {'reload': () => calls.push(['reload'])}
    };
    return window;
}


// A mock worker that's waiting - its messages are recorded
function mockWaiting(calls) {
    return {'postMessage': (message) => calls.push(['postMessage', message])};
}


test('offlineRegister', async () => {
    const updates = [];
    const onUpdate = (update) => updates.push(update);

    // No service worker - or one that can't be registered
    assert.equal(await offlineRegister(mockWindow({'hasServiceWorker': false}), 'sw.js', onUpdate), null);
    const notRegistered = mockWindow({'registers': false});
    assert.equal(await offlineRegister(notRegistered, 'sw.js', onUpdate), null);
    assert.deepEqual(notRegistered.calls, [['register', 'sw.js', {'updateViaCache': 'none'}]]);

    // The first version - it isn't an update
    const first = mockWindow();
    assert.equal(await offlineRegister(first, 'sw.js', onUpdate), first.registration);
    assert.deepEqual(updates, []);

    // ... and a version that's installed while it controls the page is an update - the page reloads to it
    const installing = {'state': 'installing', 'addEventListener': (type, listener) => {
        installing[type] = listener;
    }};
    first.navigator.serviceWorker.controller = {};
    first.registration.installing = installing;
    first.listeners['registration.updatefound']();
    installing.statechange();
    assert.deepEqual(updates, []);
    installing.state = 'installed';
    first.registration.waiting = mockWaiting(first.calls);
    installing.statechange();
    assert.equal(updates.length, 1);
    first.calls.length = 0;
    updates[0]();
    assert.deepEqual(first.calls, [['postMessage', 'update']]);
    first.listeners['serviceWorker.controllerchange']();
    assert.deepEqual(first.calls, [['postMessage', 'update'], ['reload']]);

    // A version that's installed while no version controls the page (the first, just installed) isn't an update
    updates.length = 0;
    first.navigator.serviceWorker.controller = null;
    installing.statechange();
    assert.deepEqual(updates, []);

    // A version that's waiting when the page is loaded is an update
    const calls = [];
    const waiting = mockWindow({'controller': {}, 'waiting': mockWaiting(calls)});
    await offlineRegister(waiting, 'sw.js', onUpdate);
    assert.equal(updates.length, 1);
    updates[0]();
    assert.deepEqual(calls, [['postMessage', 'update']]);

    // A page that's shown again looks for a new version - offline, there's none
    first.calls.length = 0;
    first.listeners['document.visibilitychange']();
    first.document.visibilityState = 'hidden';
    first.listeners['document.visibilitychange']();
    assert.deepEqual(first.calls, [['update']]);
    const offline = mockWindow({'updates': false});
    await offlineRegister(offline, 'sw.js', onUpdate);
    offline.listeners['document.visibilitychange']();
    await new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
    assert.deepEqual(offline.calls.at(-1), ['update']);
});
