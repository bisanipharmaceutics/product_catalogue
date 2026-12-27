/*
 * Keeps a complete copy of the catalogue on the tablet.
 *
 * The browser compares this file and the three files below with the website each
 * time the catalogue is opened. If any of them changed, it runs this file again:
 * a new copy is made beside the old one, and replaces it only once every file is
 * saved. Unchanged files are taken from the old copy, not downloaded again.
 */
importScripts('offline-files.js', 'images.js', 'products.js');

const PREFIX = 'bisani-catalogue-';
const VERSION = shortHash(JSON.stringify([offlineFiles, images, products, specialities, catalogueDate]));
const CACHE = PREFIX + VERSION;
const FILES = [...Object.keys(offlineFiles), 'products.js'];
const BASE = new URL('./', self.location).href;

self.addEventListener('install', event => {
    event.waitUntil(saveEverything().then(failed => {
        // The files already saved are kept, so the next attempt continues from here.
        if (failed) throw new Error(`${failed} files could not be saved`);
    }));
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const name of await caches.keys()) {
            if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET' || !event.request.url.startsWith(BASE)) return;
    const file = new URL(event.request.url).pathname.slice(new URL(BASE).pathname.length) || 'index.html';
    if (!FILES.includes(file)) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        return await cache.match(BASE + file) || fetch(event.request);
    })());
});

self.addEventListener('message', event => {
    const type = event.data && event.data.type;
    if (type === 'activate') self.skipWaiting();
    if (type === 'status') event.waitUntil(sendStatus(event.source));
    if (type === 'repair') event.waitUntil(saveEverything().then(() => sendStatus(event.source)));
});

// "ready" is only true when every single file is really in the saved copy.
async function sendStatus(client) {
    const cache = await caches.open(CACHE);
    const saved = new Set((await cache.keys()).map(request => request.url));
    const count = FILES.filter(file => saved.has(BASE + file)).length;
    client.postMessage({ type: 'status', version: VERSION, saved: count, total: FILES.length, ready: count === FILES.length });
}

// ======================================
// SAVING
// ======================================
async function saveEverything() {
    const cache = await caches.open(CACHE);
    const names = (await caches.keys()).filter(name => name.startsWith(PREFIX) && name !== CACHE);
    const older = await Promise.all(names.map(name => caches.open(name)));
    const waiting = [...FILES];
    let saved = 0;
    let failed = 0;

    const worker = async () => {
        while (waiting.length) {
            const file = waiting.shift();
            try {
                await saveFile(file, cache, older);
                saved++;
            } catch (error) {
                failed++;
            }
            await report({ type: 'progress', version: VERSION, saved, total: FILES.length });
        }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    return failed;
}

async function saveFile(file, cache, older) {
    const address = BASE + file;
    if (await cache.match(address)) return;

    for (const copy of older) {
        const response = await copy.match(address);
        if (response && await isCurrent(file, response)) return cache.put(address, response);
    }

    // The fingerprint in the address avoids an outdated copy held between the
    // website and the tablet.
    let response;
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            response = await fetch(`${address}?v=${offlineFiles[file] || VERSION}${attempt > 1 ? '-' + attempt : ''}`, { cache: 'no-store' });
            if (response.ok && await isCurrent(file, response)) break;
        } catch (error) {
            response = undefined;
        }
    }
    if (!response || !response.ok) throw new Error(`${file} not downloaded`);
    // An outdated product list must never be saved under the new version.
    if (file === 'products.js' && !await isCurrent(file, response)) throw new Error('product list outdated');
    await cache.put(address, response);
}

async function isCurrent(file, response) {
    const bytes = await response.clone().arrayBuffer();
    if (file === 'products.js') {
        const wanted = JSON.stringify([products, specialities, catalogueDate]);
        try {
            const read = new Function(new TextDecoder().decode(bytes) + '\n;return JSON.stringify([products, specialities, catalogueDate]);');
            return read() === wanted;
        } catch (error) {
            return false;
        }
    }
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return [...digest].map(byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 16) === offlineFiles[file];
}

async function report(message) {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    pages.forEach(page => page.postMessage(message));
}

function shortHash(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return (hash >>> 0).toString(36);
}
