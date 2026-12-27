/*
 * The screens, their addresses, and Back. The other files are:
 *   products.js, images.js   the product list and its picture files
 *   catalogue.js             reads those two, finds and searches products
 *   viewer.js                the picture: zoom, swipe, hiding the buttons
 *   offline.js, sw.js        saving for offline use, and updating
 *
 * Every screen has its own address, so Back, refresh and links work:
 *   #/                          first page
 *   #/specialities              choose a speciality
 *   #/speciality/dentist        its products
 *   #/speciality/dentist/gikool one product, stepping through that list
 *   #/all  and  #/all/gikool    the same for all products
 *   ...?q=telmisartan           the same, limited to a search
 */
const byId = id => document.getElementById(id);

// What is on screen. Only render() and handleSearch() change it.
let route = { screen: 'home' };
let shownCards = '';            // which cards are on the page now
let addressTimer = 0;
let scrollTimer = 0;
let replaceAfterBack = null;    // set when a product is chosen in the list panel
let leftAt = -Infinity;         // when Back was last asked for, until the browser has gone back
let lastPress = null;

// ======================================
// START
// ======================================
document.addEventListener('DOMContentLoaded', () => {
    startOffline();
    if (!catalogue) {
        byId('homeScreen').querySelector('.home-actions').innerHTML =
            '<p>The product list could not be read. The last change to products.js may have a missing quote or comma.</p>';
        return;
    }

    history.scrollRestoration = 'manual';
    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKey);
    document.addEventListener('error', handleCardPictureError, true);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('scroll', rememberScroll, { passive: true });
    window.addEventListener('online', retryPictures);

    byId('searchInput').addEventListener('input', handleSearch);
    startStage();
    startList();

    if (!history.state || history.state.depth === undefined) buildHistory();
    render();
});

// ======================================
// ADDRESSES AND BACK
// ======================================
function readRoute() {
    const [path, query] = window.location.hash.replace(/^#\/?/, '').split('?');
    const q = (new URLSearchParams(query).get('q') || '').trim();
    const parts = path.split('/').filter(Boolean).map(safeDecode);

    if (!parts.length) return { screen: 'home' };
    if (parts[0] === 'specialities' && parts.length === 1) return { screen: 'specialities', q };

    const list = parts[0] === 'speciality' ? parts[1] : parts[0];
    const product = parts[0] === 'speciality' ? parts[2] : parts[1];
    if (list !== ALL && !(parts[0] === 'speciality' && findSpeciality(list))) return { screen: 'missing' };
    if (!product) return { screen: 'list', list, q };
    if (!findProduct(product)) return { screen: 'missing' };

    // A product outside the list or search in its link is shown within all products.
    const inList = productsFor({ list, q }).some(item => item.id === product);
    return inList ? { screen: 'product', list, q, product } : { screen: 'product', list: ALL, q: '', product };
}

function safeDecode(text) {
    try { return decodeURIComponent(text); } catch (error) { return text; }
}

function addressOf({ screen, list, product, q }) {
    const base = list === ALL ? '#/all' : `#/speciality/${encodeURIComponent(list)}`;
    const path = { home: '#/', missing: '#/', specialities: '#/specialities', list: base, product: `${base}/${encodeURIComponent(product)}` }[screen];
    return path + (q ? `?q=${encodeURIComponent(q)}` : '');
}

function parentOf({ screen, list, q }) {
    if (screen === 'product') return { screen: 'list', list, q };
    if (screen === 'list' && list !== ALL) return { screen: 'specialities' };
    return { screen: 'home' };
}

// Opening a link directly puts its parent pages behind it, so Back and Close
// lead through the catalogue to the first page.
function buildHistory() {
    const address = window.location.href;
    const steps = [readRoute()];
    while (steps[0].screen !== 'home') steps.unshift(parentOf(steps[0]));
    steps.forEach((step, depth) => {
        history[depth ? 'pushState' : 'replaceState']({ depth }, '', step.screen === 'missing' ? address : addressOf(step));
    });
}

const depthNow = () => (history.state && history.state.depth) || 0;

function openRoute(next) {
    openAddress(addressOf(next));
}

// "focus" is the card to return to when coming back.
function openAddress(address, focus) {
    saveAddress();
    history.replaceState({ ...history.state, scroll: window.scrollY, focus }, '');
    history.pushState({ depth: depthNow() + 1 }, '', address);
    render();
}

function changeRoute(next) {
    history.replaceState({ ...history.state }, '', addressOf(next));
    render();
}

function goBack() {
    saveAddress();
    if (depthNow()) travelBack(1);
    else changeRoute(parentOf(route));
}

function goHome() {
    saveAddress();
    if (depthNow()) travelBack(depthNow());
    else changeRoute({ screen: 'home' });
}

// The browser goes back a moment after it is asked. A second press before then
// would go back twice, even out of the catalogue. The time limit is only there so
// that Back can never stay blocked.
const isTravelling = () => performance.now() - leftAt < 500;

function travelBack(steps) {
    if (isTravelling()) return;
    leftAt = performance.now();
    history.go(-steps);
}

function handlePopState() {
    leftAt = -Infinity;
    if (!history.state || history.state.depth === undefined) {
        // The address was typed by hand.
        history.replaceState({ depth: (route.depth || 0) + 1 }, '');
    }
    if (replaceAfterBack) {
        const next = replaceAfterBack;
        replaceAfterBack = null;
        changeRoute(next);
        return;
    }
    render();
}

function rememberScroll() {
    clearTimeout(scrollTimer);
    if (route.screen === 'product') return;
    scrollTimer = setTimeout(() => {
        history.replaceState({ ...history.state, scroll: window.scrollY }, '');
    }, 200);
}

// ======================================
// SHOWING A SCREEN
// ======================================
function render() {
    clearTimeout(scrollTimer);
    clearTimeout(addressTimer);
    const before = route;
    route = { ...readRoute(), depth: depthNow() };
    const { screen } = route;

    byId('homeScreen').hidden = screen !== 'home';
    byId('listScreen').hidden = screen === 'home' || screen === 'product';
    byId('productScreen').hidden = screen !== 'product';

    if (screen === 'product') {
        showProduct(before);
    } else {
        closePicture();
        if (screen !== 'home') showListScreen();
        const { scroll = 0, focus } = history.state;
        window.scrollTo(0, scroll);
        const opener = focus && document.querySelector(`#main [data-key="${CSS.escape(focus)}"]`);
        if (opener) opener.focus({ preventScroll: true });
        else if (screen !== before.screen || route.list !== before.list) byId('pageTitle').focus({ preventScroll: true });
    }
    showListPanel(Boolean(history.state.panel));

    document.title = {
        home: 'Bisani Pharmaceutics - Hope for a Faster Cure',
        product: `${(findProduct(route.product) || {}).name} - Bisani Pharmaceutics`
    }[screen] || `${byId('pageTitle').textContent} - Bisani Pharmaceutics`;
    updateIfQuiet();
}

// Used by offline.js to decide whether a new version may take over now.
function isIdleHome() {
    return route.screen === 'home';
}

// The second half of a double tap that already opened or closed something. It must
// not also press whatever has appeared under the finger.
function isSecondTap(event) {
    const isKeyboard = event.type === 'click' && event.detail === 0;
    return Boolean(lastPress) && !isKeyboard && route.depth !== lastPress.depth
        && event.timeStamp - lastPress.time < 350
        && Math.hypot(event.clientX - lastPress.x, event.clientY - lastPress.y) < 40;
}

function handleClick(event) {
    if (isSecondTap(event)) return event.preventDefault();
    lastPress = { x: event.clientX, y: event.clientY, time: event.timeStamp, depth: route.depth };
    const link = event.target.closest('a[href^="#/"]');
    if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        const href = link.getAttribute('href');
        if (href === '#/') return goHome();
        return openAddress(href, link.dataset.key);
    }

    const target = event.target.closest('[data-action]');
    if (!target) return;
    forgetTap();
    const actions = {
        'back': goBack,
        'clear-search': clearSearch,
        'search-everywhere': () => openRoute({ screen: 'list', list: ALL, q: route.q }),
        'all-products': () => openRoute({ screen: 'list', list: ALL, q: '' }),
        'previous': () => step(-1),
        'next': () => step(1),
        'open-list': openList,
        'close-list': () => byId('productList').close(),
        'choose': () => chooseFromList(target.dataset.id),
        'enlarge': toggleZoom,
        'retry-picture': () => showPicture(0),
        'retry-offline': retryOffline,
        'apply-update': applyUpdateNow
    };
    actions[target.dataset.action]();
}

function handleKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || byId('productList').open) return;
    const typing = event.target.matches('input');

    if (event.key === 'Escape') {
        if (typing && event.target.value) {
            event.preventDefault();
            event.target.value = '';
            if (event.target === byId('searchInput')) handleSearch();
        } else if (route.screen === 'product' && zoom.scale > 1) {
            glide(resetZoom);
        } else if (route.screen === 'product' && controlsHidden()) {
            showControls(true);
        } else if (route.screen !== 'home') {
            goBack();
        }
        return;
    }
    if (route.screen !== 'product' || typing) return;

    if (event.key === 'Tab') return showControls(true);
    if ((event.key === 'Enter' || event.key === ' ') && !event.target.closest('button')) {
        event.preventDefault();
        if (!event.repeat) showControls(controlsHidden());
        return;
    }

    const moves = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (zoom.scale > 1 && moves[event.key]) {
        event.preventDefault();
        moveZoom(moves[event.key][0] * 80, moves[event.key][1] * 80);
    } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        step(-1);
    } else if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        step(1);
    } else if (event.key === '+' || event.key === '=') {
        zoomBy(1.4);
    } else if (event.key === '-') {
        zoomBy(1 / 1.4);
    } else if (event.key === '0') {
        resetZoom();
    }
}

// ======================================
// SEARCH BOX
// ======================================
function handleSearch() {
    // On the page for a bad link, a search looks through all products.
    if (route.screen === 'missing') Object.assign(route, { screen: 'list', list: ALL });
    route.q = byId('searchInput').value.trim();
    showListScreen();
    window.scrollTo(0, 0);
    clearTimeout(addressTimer);
    addressTimer = setTimeout(saveAddress, 300);
}

function saveAddress() {
    clearTimeout(addressTimer);
    if (route.screen !== 'list' && route.screen !== 'specialities') return;
    if (window.location.hash !== addressOf(route)) history.replaceState({ ...history.state }, '', addressOf(route));
}

function clearSearch() {
    byId('searchInput').value = '';
    handleSearch();
    byId('searchInput').focus();
}

// ======================================
// SPECIALITIES AND PRODUCT CARDS
// ======================================
function showListScreen() {
    const { screen, q = '' } = route;
    const list = route.list || ALL;
    const input = byId('searchInput');
    if (input.value.trim() !== q) input.value = q;
    byId('clearSearch').hidden = !input.value;
    byId('pageTitle').textContent = { specialities: q ? 'All Products' : 'Speciality', missing: 'Not found' }[screen] || listName(list);

    const cards = `${screen}|${list}|${q}`;
    if (cards === shownCards) return retryCardPictures();
    shownCards = cards;

    if (screen === 'missing') {
        byId('resultCount').textContent = '';
        byId('main').innerHTML = emptyState('This page is not in the catalogue',
            '<button type="button" class="button primary" data-action="all-products">Show all products</button>');
        return;
    }
    if (screen === 'specialities' && !q) {
        byId('resultCount').textContent = '';
        byId('main').innerHTML = `<ul class="speciality-grid">${catalogue.specialities.map(specialityCard).join('')}</ul>`;
        return;
    }

    const found = productsFor({ list, q });
    byId('resultCount').textContent = q ? `${found.length} found` : '';

    const elsewhere = q && list !== ALL ? search(q, catalogue.products).length - found.length : 0;
    const everywhere = elsewhere
        ? `<button type="button" class="button${found.length ? '' : ' primary'}" data-action="search-everywhere">Show ${elsewhere} more in All Products</button>`
        : '';

    byId('main').innerHTML = found.length
        ? `<ul class="product-grid">${found.map(product => productCard(product, list, q)).join('')}</ul>
           ${everywhere && `<p class="elsewhere">${everywhere}</p>`}`
        : emptyState(
            q ? `Nothing found for “${escapeHtml(q)}”${list === ALL ? '' : ` in ${escapeHtml(listName(list))}`}` : 'No products listed here yet',
            q ? `${everywhere}<button type="button" class="button${everywhere ? '' : ' primary'}" data-action="clear-search">Clear search</button>` : '');
}

function emptyState(title, buttons) {
    return `<div class="empty-state"><h2>${title}</h2><div class="empty-actions">${buttons}</div></div>`;
}

function specialityCard(speciality) {
    return card(speciality, addressOf({ screen: 'list', list: speciality.id }));
}

function productCard(product, list, q) {
    return card(product, addressOf({ screen: 'product', list, q, product: product.id }));
}

function card(item, address) {
    return `
        <li>
            <a class="card" href="${escapeHtml(address)}" data-key="${escapeHtml(item.id)}">
                ${cardPicture(item)}
                <span class="card-name">${escapeHtml(item.name)}</span>
            </a>
        </li>`;
}

function cardPicture(item) {
    const image = thumbOf(item);
    if (!image) return '<span class="missing-picture">Picture not added yet</span>';
    return `<img src="${escapeHtml(image.src)}" alt="" data-card-picture width="${image.width}" height="${image.height}" decoding="async" loading="lazy">`;
}

function handleCardPictureError(event) {
    if (!event.target.matches || !event.target.matches('[data-card-picture]')) return;
    const note = document.createElement('span');
    note.className = 'missing-picture';
    note.dataset.src = event.target.src;
    note.textContent = 'Picture did not load';
    note.failedPicture = event.target;
    event.target.replaceWith(note);
}

function retryCardPictures() {
    document.querySelectorAll('.missing-picture[data-src]').forEach(note => {
        const picture = note.failedPicture;
        note.replaceWith(picture);
        picture.src = note.dataset.src;
    });
}

// The connection is back: load what is missing on this screen.
function retryPictures() {
    retryCardPictures();
    if (route.screen === 'product' && !byId('pictureProblem').hidden) showPicture(0);
}

// ======================================
// PRODUCT SCREEN
// ======================================
function showProduct(before) {
    const product = findProduct(route.product);
    const list = productsFor(route);
    const position = list.indexOf(product);
    const isStep = before.screen === 'product';

    byId('productName').textContent = product.name;
    setStep('previousButton', 'Previous product', list[position - 1]);
    setStep('nextButton', 'Next product', list[position + 1]);

    if (isStep && before.product === route.product) return;
    if (!isStep) showControls(true);
    describeStage();
    const from = isStep ? list.findIndex(item => item.id === before.product) : -1;
    showPicture(from < 0 ? 0 : position - from);
    if (isStep) {
        byId('announcer').textContent = `${product.name}, ${position + 1} of ${list.length}`;
    } else {
        byId('productName').focus({ preventScroll: true });
    }

    // Fetch the neighbours now, so the next swipe is instant.
    [list[position + 1], list[position - 1]].forEach(neighbour => {
        const image = neighbour && pictureOf(neighbour);
        if (image) new Image().src = image.full.src;
    });
}

function setStep(id, label, product) {
    const button = byId(id);
    button.disabled = !product;
    button.setAttribute('aria-label', product ? `${label}: ${product.name}` : `${label}: none`);
}

function step(direction) {
    const list = productsFor(route);
    const next = list[list.findIndex(item => item.id === route.product) + direction];
    if (next) changeRoute({ ...route, product: next.id });
    return Boolean(next);
}

// ======================================
// LIST PANEL
// ======================================
function startList() {
    const panel = byId('productList');
    panel.addEventListener('close', () => {
        // Closed with its button, Escape or a tap outside: also step back over it.
        if (history.state.panel) travelBack(1);
    });
    panel.addEventListener('click', event => {
        if (event.target === panel) panel.close();
    });
}

function openList() {
    if (isTravelling()) return;
    forgetTap();
    history.pushState({ depth: depthNow() + 1, panel: true }, '');
    route.depth = depthNow();
    showListPanel(true);
}

function showListPanel(open) {
    const panel = byId('productList');
    if (!open || route.screen !== 'product') {
        if (panel.open) panel.close();
        return;
    }
    if (panel.open) return;
    panel.showModal();
    showListItems();
}

function showListItems() {
    byId('listTitle').textContent = route.q ? 'Search results' : listName(route.list);
    byId('listItems').innerHTML = productsFor(route).map(product => `
        <li>
            <button type="button" data-action="choose" data-id="${escapeHtml(product.id)}" ${product.id === route.product ? 'aria-current="true"' : ''}>${escapeHtml(product.name)}</button>
        </li>`).join('');
    const current = byId('listItems').querySelector('[aria-current]');
    current.scrollIntoView({ block: 'center' });
    current.focus({ preventScroll: true });
}

function chooseFromList(id) {
    if (isTravelling()) return;
    replaceAfterBack = { ...route, product: id };
    travelBack(1);      // over the panel, then handlePopState shows the product
}

// ======================================
// UTILITY
// ======================================
function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
