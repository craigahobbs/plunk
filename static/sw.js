// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

// Plunk's service worker - it stores Plunk's files, so that Plunk runs offline (and installs as an application). It's a
// classic script, not a module (a module service worker isn't every browser's), so it has no imports.
//
// Its version is the published files' - "make app" writes it, and the list of the files to store ("precache.json"). A
// new version is installed beside the version that controls Plunk's pages, and takes control when the page is reloaded
// to it (see app/offline.js) - so a page never has one version's files and another's.


// The version of the published files - a deploy that changes a file is a new version, which a browser installs
const version = 'development';


// The cache of the version's files
const cacheName = `plunk-${version}`;


// The version's files are stored when it's installed - each file of its list, fetched from the server, not from the
// browser's cache. A version that has no list (one that isn't published) isn't installed.
self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const response = await self.fetch('precache.json', {'cache': 'no-cache'});
        if (!response.ok) {
            throw new Error(`Plunk's list of files could not be fetched (${response.status})`);
        }
        const files = await response.json();
        const cache = await self.caches.open(cacheName);
        await cache.addAll(files.map((file) => new self.Request(file, {'cache': 'reload'})));
    })());
});


// When the version takes control, the other versions' files are deleted - and it controls the pages that are open
self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await self.caches.keys();
        await Promise.all(names.filter((name) => name.startsWith('plunk-') && name !== cacheName).map((name) => self.caches.delete(name)));
        await self.clients.claim();
    })());
});


// A request for one of Plunk's files is answered from the cache - Plunk's page (its URL, with or without a query) is
// its "index.html". A file that isn't stored, and anything that isn't Plunk's (a shared album's file), is the network's.
self.addEventListener('fetch', (event) => {
    const {request} = event;
    const {scope} = self.registration;
    if (request.method !== 'GET' || !request.url.startsWith(scope)) {
        return;
    }
    event.respondWith((async () => {
        const url = request.url.replace(/[?#].*$/, '');
        const cache = await self.caches.open(cacheName);
        const cached = await cache.match(url === scope ? `${scope}index.html` : request, {'ignoreSearch': true});
        return cached ?? self.fetch(request);
    })());
});


// A page's "update" message - the version that's waiting takes control, and the page reloads to it
self.addEventListener('message', (event) => {
    if (event.data === 'update') {
        self.skipWaiting();
    }
});
