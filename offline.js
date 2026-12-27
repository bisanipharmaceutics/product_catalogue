/*
 * Saves the catalogue on the tablet (through sw.js), shows whether that worked,
 * and moves to a new version when it will not interrupt anyone.
 */
const offline = {
    state: 'checking',      // checking, saving, ready, failed, unsupported
    saved: 0,
    total: 0,
    version: '',
    update: '',             // '', saving, failed, waiting: a newer version beside the saved one
    registration: null
};

const pageOpenedAt = Date.now();
let pageTouched = false;
let reloadWanted = false;
let lastCheck = Date.now();

function startOffline() {
    showOfflineStatus();
    if (!('serviceWorker' in navigator) || !window.caches) return setOffline({ state: 'unsupported' });

    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('message', event => receiveMessage(event.data));
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return;     // first visit: this page is already the newest
        reloadWanted = true;
        updateIfQuiet();
    });

    ['pointerdown', 'keydown'].forEach(type => {
        document.addEventListener(type, () => { pageTouched = true; }, { once: true, capture: true });
    });
    document.addEventListener('visibilitychange', () => {
        updateIfQuiet();
        if (!document.hidden && Date.now() - lastCheck > 15 * 60 * 1000) checkForUpdate();
    });
    window.addEventListener('online', () => {
        if (offline.state === 'failed' || offline.update === 'failed') retryOffline();
        else checkForUpdate();
    });

    registerOffline();
}

async function registerOffline() {
    try {
        const registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
        offline.registration = registration;
        registration.onupdatefound = () => follow(registration.installing);
        follow(registration.installing || registration.waiting);
        if (registration.active) registration.active.postMessage({ type: 'status' });
    } catch (error) {
        setOffline({ state: 'failed' });
    }
}

// Watches a version while it is being saved.
function follow(worker) {
    if (!worker || worker.followed) return;
    worker.followed = true;

    const react = () => {
        const isUpdate = Boolean(offline.registration.active) && offline.registration.active !== worker;
        if (worker.state === 'installing') setOffline(isUpdate ? { update: 'saving' } : { state: 'saving' });
        if (worker.state === 'installed' && isUpdate) {
            setOffline({ update: 'waiting' });
            updateIfQuiet();
        }
        if (worker.state === 'activated') {
            setOffline({ update: '' });
            worker.postMessage({ type: 'status' });
        }
        if (worker.state === 'redundant' && offline.update !== 'waiting') {
            setOffline(offline.registration.active ? { update: 'failed' } : { state: 'failed' });
        }
    };
    worker.addEventListener('statechange', react);
    react();
}

function receiveMessage(message) {
    if (message.type === 'progress') {
        if (offline.state === 'ready' && offline.update !== 'saving') return;
        setOffline({ saved: message.saved, total: message.total });
    }
    if (message.type === 'status') {
        if (message.ready) {
            setOffline({ state: 'ready', version: message.version });
            // An installed app may ask for storage the browser will not clear.
            if (matchMedia('(display-mode: standalone)').matches && navigator.storage && navigator.storage.persist) {
                navigator.storage.persist();
            }
        } else if (offline.state === 'checking') {
            // Some saved files were cleared by the browser: fetch only those.
            setOffline({ state: 'saving', version: message.version });
            offline.registration.active.postMessage({ type: 'repair' });
        } else {
            setOffline({ state: 'failed' });
        }
    }
}

function retryOffline() {
    const { registration } = offline;
    if (offline.state === 'failed' && registration && registration.active) {
        setOffline({ state: 'checking' });
        registration.active.postMessage({ type: 'status' });
    } else if (offline.state === 'failed') {
        setOffline({ state: 'saving', saved: 0 });
        registerOffline();
    } else {
        setOffline({ update: 'saving', saved: 0 });
        checkForUpdate();
    }
}

async function checkForUpdate() {
    lastCheck = Date.now();
    if (!offline.registration) return;
    try {
        await offline.registration.update();
        if (offline.update === 'saving' && !offline.registration.installing) setOffline({ update: '' });
    } catch (error) {
        // No connection. The saved version stays in use.
        if (offline.update === 'saving') setOffline({ update: 'failed' });
    }
}

// A new version takes over on the first page, while the tablet is put away, or
// just after opening. Reloading keeps the screen, search and position.
function updateIfQuiet() {
    const justOpened = !pageTouched && Date.now() - pageOpenedAt < 10000;
    if (document.hidden || justOpened || isIdleHome()) applyUpdate();
}

function applyUpdate() {
    if (reloadWanted) {
        window.location.reload();
    } else if (offline.registration && offline.registration.waiting) {
        offline.registration.waiting.postMessage({ type: 'activate' });
    }
}

function applyUpdateNow() {
    pageTouched = false;    // the user asked for it, so do not wait for a quiet moment
    if (!reloadWanted) navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload());
    applyUpdate();
}

// ======================================
// WHAT THE EMPLOYEE SEES
// ======================================
function setOffline(changes) {
    Object.assign(offline, changes);
    showOfflineStatus();
}

function showOfflineStatus() {
    const progress = offline.total ? `: ${offline.saved} of ${offline.total}` : '';
    const main = {
        checking: 'Checking the offline copy',
        saving: `Saving for offline use${progress}`,
        ready: 'Ready offline: everything is saved',
        failed: 'Not ready offline. Some files did not download. Check the connection.',
        unsupported: 'This browser cannot save the catalogue. It needs a connection.'
    }[offline.state];
    const update = {
        saving: `Getting a newer version${progress}`,
        failed: 'A newer version did not download. This one still works.',
        waiting: 'A newer version is ready.'
    }[offline.update] || '';
    const date = typeof catalogueDate === 'string' && catalogueDate ? `Product list of ${catalogueDate}` : '';
    const version = offline.version ? `version ${offline.version}` : '';

    document.querySelectorAll('[data-offline-status]').forEach(place => {
        place.dataset.state = offline.state;
        place.querySelector('[data-offline-text]').textContent = main;
        place.querySelector('[data-offline-update]').textContent = update;
        place.querySelector('[data-offline-version]').textContent = [date, version].filter(Boolean).join(', ');
        place.querySelector('[data-action="retry-offline"]').hidden = offline.state !== 'failed' && offline.update !== 'failed';
        place.querySelector('[data-action="apply-update"]').hidden = offline.update !== 'waiting' && !reloadWanted;
    });
}
