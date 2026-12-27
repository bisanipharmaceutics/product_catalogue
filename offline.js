/*
 * Saves the catalogue on the tablet (through sw.js), shows whether that worked,
 * and moves to a new version when it will not interrupt anyone.
 */
const offline = {
    state: 'checking',      // checking, saving, ready, failed, unsupported
    saved: 0,
    total: 0,
    update: '',             // '', saving, failed, waiting: a newer version beside the saved one
    registration: null
};

const pageOpenedAt = Date.now();
let pageTouched = false;
let reloadWanted = false;       // a newer version is in use, but this page is still the old one
let updateAsked = false;        // "Update now" was pressed
let lastCheck = Date.now();

function startOffline() {
    showOfflineStatus();
    if (!canSaveOffline()) return setOffline({ state: 'unsupported' });

    let hasVersion = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('message', event => receiveMessage(event.data));
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hasVersion) {
            // First visit: this page is already the newest. Only later changes count.
            hasVersion = true;
            return;
        }
        reloadWanted = true;
        showOfflineStatus();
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

// A browser that blocks storage gives an error for merely looking. The catalogue
// itself must still open.
function canSaveOffline() {
    try {
        return Boolean(navigator.serviceWorker && window.caches);
    } catch (error) {
        return false;
    }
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
    let isSaved = false;

    const react = () => {
        const isUpdate = Boolean(offline.registration.active) && offline.registration.active !== worker;
        if (worker.state === 'installing') setOffline(isUpdate ? { update: 'saving' } : { state: 'saving' });
        if (worker.state === 'installed' || worker.state === 'activated') isSaved = true;
        if (worker.state === 'installed' && isUpdate) {
            setOffline({ update: 'waiting' });
            updateIfQuiet();
        }
        if (worker.state === 'activated') {
            setOffline({ update: '' });
            worker.postMessage({ type: 'status' });
        }
        // A saved version also ends here, when a newer one replaces it. That is no failure.
        if (worker.state === 'redundant' && !isSaved) {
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
            setOffline({ state: 'ready' });
            // An installed app may ask for storage the browser will not clear.
            if (matchMedia('(display-mode: standalone)').matches && navigator.storage && navigator.storage.persist) {
                navigator.storage.persist().catch(() => {});
            }
        } else if (offline.state === 'checking') {
            // Some saved files were cleared by the browser: fetch only those.
            setOffline({ state: 'saving' });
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
    if (updateAsked || document.hidden || justOpened || isIdleHome()) applyUpdate();
}

function applyUpdate() {
    if (reloadWanted) {
        window.location.reload();
    } else if (offline.registration && offline.registration.waiting) {
        offline.registration.waiting.postMessage({ type: 'activate' });
    }
}

function applyUpdateNow() {
    updateAsked = true;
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
    const { state, update } = offline;
    const progress = offline.total ? `: ${offline.saved} of ${offline.total}` : '';
    const updateReady = update === 'waiting' || reloadWanted;
    const failed = state === 'failed' || update === 'failed';
    const date = typeof catalogueDate === 'string' && catalogueDate ? `, product list of ${catalogueDate}` : '';

    let text = {
        checking: 'Checking the offline copy',
        saving: `Saving for offline use${progress}`,
        ready: `Ready offline${date}`,
        failed: 'Not ready offline. Check the connection.',
        unsupported: 'This browser needs an internet connection'
    }[state];
    if (state === 'ready' && update === 'saving') text = `Getting a newer version${progress}`;
    if (state === 'ready' && update === 'failed') text = 'The newer version did not download. This one still works.';
    if (state !== 'failed' && updateReady) text = 'A newer version is ready';

    document.querySelectorAll('[data-offline-status]').forEach(place => {
        // Beside the products, only what the employee can act on.
        place.hidden = 'onlyWhenNeeded' in place.dataset && !failed && !updateReady;
        place.toggleAttribute('data-problem', failed || state === 'unsupported');
        place.querySelector('[data-offline-text]').textContent = text;
        place.querySelector('[data-action="retry-offline"]').hidden = !failed;
        place.querySelector('[data-action="apply-update"]').hidden = !updateReady;
    });
}
