/*
 * The catalogue. Products are in products.js, picture files in images.js,
 * offline saving in offline.js and sw.js.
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
const ALL = 'all';

let route = { screen: 'home' };
let shownCards = '';            // which cards are on the page now
let addressTimer = 0;
let scrollTimer = 0;
let replaceAfterBack = null;    // set when a product is chosen in the list panel

// ======================================
// START
// ======================================
document.addEventListener('DOMContentLoaded', () => {
    startOffline();
    if (typeof products === 'undefined' || typeof images === 'undefined') {
        byId('homeScreen').querySelector('.home-actions').innerHTML =
            '<p>The product list could not be read. The last change to products.js may have a missing quote or comma.</p>';
        byId('homeSearch').hidden = true;
        return;
    }

    history.scrollRestoration = 'manual';
    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKey);
    document.addEventListener('error', handleCardPictureError, true);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('scroll', rememberScroll, { passive: true });
    window.addEventListener('online', retryPictures);

    byId('homeSearch').addEventListener('submit', event => {
        event.preventDefault();
        openRoute({ screen: 'list', list: ALL, q: byId('homeSearchInput').value.trim() });
    });
    byId('searchInput').addEventListener('input', handleSearch);
    byId('listSearchInput').addEventListener('input', showListItems);
    startStage();
    startFullScreen();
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
    const base = list === ALL ? '#/all' : `#/speciality/${list}`;
    const path = { home: '#/', missing: '#/', specialities: '#/specialities', list: base, product: `${base}/${product}` }[screen];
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

function openRoute(next, focus) {
    saveAddress();
    history.replaceState({ ...history.state, scroll: window.scrollY, focus }, '');
    history.pushState({ depth: depthNow() + 1 }, '', addressOf(next));
    render();
}

function changeRoute(next) {
    history.replaceState({ ...history.state }, '', addressOf(next));
    render();
}

function goBack() {
    saveAddress();
    if (depthNow()) history.back();
    else changeRoute(parentOf(route));
}

function goHome() {
    saveAddress();
    if (depthNow()) history.go(-depthNow());
    else changeRoute({ screen: 'home' });
}

function handlePopState() {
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
    return route.screen === 'home' && !byId('homeSearchInput').value;
}

function handleClick(event) {
    const link = event.target.closest('a[href^="#/"]');
    if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        const href = link.getAttribute('href');
        if (href === '#/') return goHome();
        saveAddress();
        history.replaceState({ ...history.state, scroll: window.scrollY, focus: link.dataset.key }, '');
        history.pushState({ depth: depthNow() + 1 }, '', href);
        return render();
    }

    const target = event.target.closest('[data-action]');
    if (!target) return;
    const actions = {
        'back': goBack,
        'clear-search': clearSearch,
        'search-everywhere': () => openRoute({ screen: 'list', list: ALL, q: route.q }),
        'all-products': () => openRoute({ screen: 'list', list: ALL, q: '' }),
        'previous': () => step(-1),
        'next': () => step(1),
        'open-list': openList,
        'close-list': () => byId('productList').close(),
        'clear-list-search': () => { byId('listSearchInput').value = ''; showListItems(); byId('listSearchInput').focus(); },
        'choose': () => chooseFromList(target.dataset.id),
        'enlarge': () => (zoom.scale > 1 ? resetZoom() : zoomBy(2)),
        'zoom-in': () => zoomBy(1.4),
        'zoom-out': () => zoomBy(1 / 1.4),
        'half': () => chooseHalf(target.dataset.half),
        'retry-picture': () => showPicture(0),
        'full-screen': toggleFullScreen,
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
            resetZoom();
        } else if (fullScreenElement()) {
            toggleFullScreen();
        } else if (route.screen !== 'home') {
            goBack();
        }
        return;
    }
    if (route.screen !== 'product' || typing) return;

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
// PRODUCTS AND SEARCH
// ======================================
const findProduct = id => products.find(product => product.id === id);
const findSpeciality = id => specialities.find(speciality => speciality.id === id);
const listName = list => (list === ALL ? 'All Products' : findSpeciality(list).name);

function productsFor({ list, q }) {
    const speciality = list !== ALL && findSpeciality(list);
    const inList = speciality
        ? products.filter(product => (product.specialities || []).includes(speciality.name))
        : products;
    return q ? search(q, inList) : inList;
}

// "Cefbis-O", "cefbis o" and "CEFBISO" all become "cefbiso".
function simplify(text) {
    return String(text || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function namesOf(item) {
    return [item.name, ...(item.aliases || []), ...(item.variants || []).map(variant => variant.name)].map(simplify);
}

function contentsOf(item) {
    return [item, ...(item.variants || [])].flatMap(part => [part.composition, part.form]).map(simplify);
}

function search(q, within) {
    const wanted = simplify(q);
    if (!wanted) return [];
    // One or two letters would match nearly every ingredient, so they only match names.
    const has = (item, text) => namesOf(item).some(name => name.includes(text))
        || (text.length > 2 && contentsOf(item).some(content => content.includes(text)));

    if (products.some(item => has(item, wanted))) return within.filter(item => has(item, wanted));

    // Several words in another order, such as "paracetamol aceclofenac".
    const words = q.split(/[^\p{L}\p{N}]+/u).map(simplify).filter(Boolean);
    return within.filter(item => words.every(word => has(item, word)));
}

// For "telmihope am", only the AM line of the family. Nothing when all lines match.
function matchingVariants(product, q) {
    const wanted = simplify(q);
    const variants = product.variants || [];
    if (wanted.length < 3) return [];
    const byName = variants.filter(variant => simplify(variant.name).includes(wanted));
    const found = byName.length ? byName : variants.filter(variant => contentsOf(variant).some(content => content.includes(wanted)));
    return found.length < variants.length ? found : [];
}

function handleSearch() {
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
    byId('homeLink').hidden = depthNow() < 2;
    byId('pageTitle').textContent = { specialities: q ? 'All Products' : 'Specialities', missing: 'Not found' }[screen] || listName(list);

    const cards = `${screen}|${list}|${q}`;
    if (cards === shownCards) return;
    shownCards = cards;

    if (screen === 'missing') {
        byId('resultCount').textContent = '';
        byId('main').innerHTML = emptyState('This page is not in the catalogue', 'The product may have been removed, or the link is incomplete.',
            '<button type="button" class="button primary" data-action="all-products">Show all products</button>');
        return;
    }
    if (screen === 'specialities' && !q) {
        byId('resultCount').textContent = '';
        byId('main').innerHTML = `<ul class="speciality-grid">${specialities.map(specialityCard).join('')}</ul>`;
        return;
    }

    const found = productsFor({ list, q });
    byId('resultCount').textContent = q ? `${found.length} found` : countText(found.length);

    const elsewhere = q && list !== ALL ? search(q, products).length - found.length : 0;
    const everywhere = elsewhere
        ? `<button type="button" class="button${found.length ? '' : ' primary'}" data-action="search-everywhere">Show ${elsewhere} more in All Products</button>`
        : '';

    byId('main').innerHTML = found.length
        ? `<ul class="product-grid">${found.map(product => productCard(product, list, q)).join('')}</ul>
           ${everywhere && `<p class="elsewhere">${everywhere}</p>`}`
        : emptyState(
            q ? `Nothing found for “${escapeHtml(q)}”${list === ALL ? '' : ` in ${escapeHtml(listName(list))}`}` : 'No products listed here yet',
            q ? 'Try the first few letters of the product name, or a single ingredient.' : '',
            q ? `${everywhere}<button type="button" class="button${everywhere ? '' : ' primary'}" data-action="clear-search">Clear search</button>` : '');
}

const countText = count => `${count} ${count === 1 ? 'product' : 'products'}`;

function emptyState(title, text, buttons) {
    return `<div class="empty-state"><h2>${title}</h2><p>${text}</p><div class="empty-actions">${buttons}</div></div>`;
}

function specialityCard({ id, name, picture }) {
    return `
        <li>
            <a class="card" href="#/speciality/${escapeHtml(id)}" data-key="${escapeHtml(id)}">
                ${cardPicture(picture, name)}
                <span class="card-name">${escapeHtml(name)}</span>
                <span class="card-count">${countText(productsFor({ list: id }).length)}</span>
            </a>
        </li>`;
}

function productCard(product, list, q) {
    const speciality = list !== ALL && findSpeciality(list).name;
    const variants = (product.variants || []).filter(variant => !(variant.notListedFor || []).includes(speciality));
    return `
        <li>
            <a class="card" href="${escapeHtml(addressOf({ screen: 'product', list, q, product: product.id }))}" data-key="${escapeHtml(product.id)}">
                ${cardPicture(product.picture, product.name)}
                <span class="card-name">${escapeHtml(product.name || product.id)}</span>
                <span class="card-facts">${factsHtml({ ...product, variants })}</span>
            </a>
        </li>`;
}

function cardPicture(picture, name) {
    const image = images[picture] && images[picture].thumb;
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

// The connection is back: load what is missing on this screen.
function retryPictures() {
    document.querySelectorAll('.missing-picture[data-src]').forEach(note => {
        const picture = note.failedPicture;
        note.replaceWith(picture);
        picture.src = note.dataset.src;
    });
    if (!byId('pictureProblem').hidden) showPicture(0);
}

// Composition and form as printed on the artwork. Empty fields show nothing.
function factsHtml(product, marked = []) {
    const parts = (product.variants || []).length ? product.variants : [product];
    return parts.map(part => {
        const { composition = '', form = '' } = part;
        const name = part === product ? '' : part.name;
        const showForm = form && !composition.toLowerCase().includes(form.toLowerCase());
        if (!name && !composition && !form) return '';
        return `<span class="fact${marked.includes(part) ? ' marked' : ''}">
            ${name ? `<b>${escapeHtml(name)}</b>` : ''}
            <span>${escapeHtml(composition)}${showForm ? ` <span class="form">${escapeHtml(form)}</span>` : ''}</span>
        </span>`;
    }).join('');
}

// ======================================
// PRODUCT SCREEN
// ======================================
function showProduct(before) {
    const product = findProduct(route.product);
    const list = productsFor(route);
    const position = list.indexOf(product);
    const isStep = before.screen === 'product';

    byId('productName').textContent = product.name || product.id;
    byId('productPosition').textContent = `${position + 1} of ${list.length}${route.q ? ' found' : ''}`;
    byId('productFacts').innerHTML = factsHtml(product, matchingVariants(product, route.q));

    setStep('previousButton', 'Previous product', list[position - 1]);
    setStep('nextButton', 'Next product', list[position + 1]);

    if (isStep && before.product === route.product) return layoutPicture();
    const from = isStep ? list.findIndex(item => item.id === before.product) : -1;
    showPicture(from < 0 ? 0 : position - from);
    if (isStep) {
        byId('announcer').textContent = `${product.name}, ${position + 1} of ${list.length}`;
    } else {
        byId('productName').focus({ preventScroll: true });
    }

    // Fetch the neighbours now, so the next swipe is instant.
    [list[position + 1], list[position - 1]].forEach(neighbour => {
        const image = neighbour && images[neighbour.picture];
        if (image) new Image().src = image.full.src;
    });
}

function contextName() {
    return route.q ? `Search: ${route.q}` : listName(route.list);
}

function setStep(id, label, product) {
    const button = byId(id);
    button.disabled = !product;
    button.querySelector('span').textContent = product ? product.name : '';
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
        if (history.state.panel && !replaceAfterBack) history.back();
    });
    panel.addEventListener('click', event => {
        if (event.target === panel) panel.close();
    });
}

function openList() {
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
    byId('listSearchInput').value = '';
    panel.showModal();
    showListItems();
}

function showListItems() {
    const q = byId('listSearchInput').value.trim();
    const found = q ? search(q, products) : productsFor(route);
    byId('clearListSearch').hidden = !q;
    byId('listTitle').textContent = q ? `${found.length} found` : `${contextName()} (${found.length})`;
    byId('listItems').innerHTML = found.map(product => `
        <li>
            <button type="button" data-action="choose" data-id="${escapeHtml(product.id)}" ${product.id === route.product ? 'aria-current="true"' : ''}>
                <span class="list-name">${escapeHtml(product.name)}</span>
                <span class="list-facts">${factsHtml(product)}</span>
            </button>
        </li>`).join('') || `<li class="list-empty">Nothing found for “${escapeHtml(q)}”. Try the first few letters, or a single ingredient.</li>`;

    byId('listItems').scrollTop = 0;
    const current = byId('listItems').querySelector('[aria-current]');
    if (current && !q) {
        current.scrollIntoView({ block: 'center' });
        if (document.activeElement !== byId('listSearchInput')) current.focus({ preventScroll: true });
    }
}

function chooseFromList(id) {
    const q = byId('listSearchInput').value.trim();
    replaceAfterBack = q ? { screen: 'product', list: ALL, q, product: id } : { ...route, product: id };
    history.back();     // over the panel, then handlePopState shows the product
}

// ======================================
// PICTURE: FITTING, HALVES, ZOOM AND SWIPE
// ======================================
const zoom = { scale: 1, x: 0, y: 0, max: 4 };
const picture = { width: 0, height: 0 };    // size on screen before zooming
let half = 'whole';
let loadingTimer = 0;

const upright = matchMedia('(orientation: portrait)');

function startStage() {
    try { half = sessionStorage.getItem('half') || 'whole'; } catch (error) { /* storage switched off */ }
    new ResizeObserver(() => { resetZoom(); layoutPicture(); }).observe(byId('stage'));
    startGestures(byId('stage'));
}

function closePicture() {
    clearTimeout(loadingTimer);
    byId('sheet').innerHTML = '';
    byId('pictureProblem').hidden = true;
    byId('loadingNote').hidden = true;
}

function showPicture(direction) {
    const product = findProduct(route.product);
    const image = images[product.picture];
    closePicture();
    resetZoom();
    if (!image || !image.full) {
        byId('pictureProblem').hidden = false;
        byId('pictureProblem').querySelector('p').textContent = 'No picture has been added for this product yet.';
        byId('pictureProblem').querySelector('button').hidden = true;
        return;
    }

    // The small picture fills the place until the sharp one arrives.
    const sheet = byId('sheet');
    sheet.innerHTML = `<div class="crop${direction ? (direction > 0 ? ' from-right' : ' from-left') : ''}">
        <img src="${escapeHtml(image.thumb.src)}" alt="">
        <img src="${escapeHtml(image.full.src)}" alt="${escapeHtml(product.name)} product page" draggable="false">
    </div>`;
    const [small, full] = sheet.querySelectorAll('img');
    small.onerror = () => { small.hidden = true; };
    full.onload = () => {
        clearTimeout(loadingTimer);
        byId('loadingNote').hidden = true;
        small.hidden = true;
    };
    full.onerror = () => {
        clearTimeout(loadingTimer);
        full.hidden = true;
        byId('loadingNote').hidden = true;
        byId('pictureProblem').hidden = false;
        byId('pictureProblem').querySelector('p').textContent = 'The picture did not load. Check the connection.';
        byId('pictureProblem').querySelector('button').hidden = false;
    };
    if (!full.complete) loadingTimer = setTimeout(() => { byId('loadingNote').hidden = false; }, 600);
    layoutPicture();
}

function layoutPicture() {
    if (route.screen !== 'product') return;
    const product = findProduct(route.product);
    const image = images[product.picture] && images[product.picture].full;
    const canSplit = Boolean(image && product.splitAt) && upright.matches;
    byId('halves').hidden = !canSplit;
    byId('halves').querySelectorAll('button').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.half === half));
    });
    const crop = byId('sheet').firstElementChild;
    if (!image || !crop) return;

    const part = canSplit ? half : 'whole';
    const share = { whole: 1, left: product.splitAt, right: 1 - product.splitAt }[part];
    const stage = byId('stage');
    const fit = Math.min(stage.clientWidth / (image.width * share), stage.clientHeight / image.height);
    picture.width = image.width * share * fit;
    picture.height = image.height * fit;
    zoom.max = Math.min(8, Math.max(4, 2 * image.width / (image.width * fit)));

    byId('sheet').style.width = `${picture.width}px`;
    byId('sheet').style.height = `${picture.height}px`;
    crop.querySelectorAll('img').forEach(img => {
        img.style.width = `${image.width * fit}px`;
        img.style.left = part === 'right' ? `${-image.width * fit * product.splitAt}px` : '0';
    });
    placePicture();
}

function chooseHalf(part) {
    half = part;
    try { sessionStorage.setItem('half', part); } catch (error) { /* storage switched off */ }
    resetZoom();
    layoutPicture();
}

function placePicture(swipe = 0) {
    const stage = byId('stage');
    const reach = (size, room) => Math.max(0, (size * zoom.scale - room) / 2);
    const limitX = reach(picture.width, stage.clientWidth);
    const limitY = reach(picture.height, stage.clientHeight);
    zoom.x = Math.max(-limitX, Math.min(limitX, zoom.x));
    zoom.y = Math.max(-limitY, Math.min(limitY, zoom.y));
    byId('sheet').style.transform =
        `translate(-50%, -50%) translate(${zoom.x + swipe}px, ${zoom.y}px) scale(${zoom.scale})`;

    const zoomed = zoom.scale > 1;
    stage.classList.toggle('zoomed', zoomed);
    byId('zoomButtons').hidden = !zoomed;
    byId('enlargeButton').querySelector('span').textContent = zoomed ? 'Fit screen' : 'Enlarge';
    byId('enlargeButton').querySelector('use').setAttribute('href', zoomed ? '#i-fit' : '#i-enlarge');
}

function resetZoom() {
    Object.assign(zoom, { scale: 1, x: 0, y: 0 });
    placePicture();
}

// Keeps the point under the fingers in place. x and y are measured from the middle.
function zoomTo(scale, x = 0, y = 0) {
    const next = Math.max(1, Math.min(zoom.max, scale));
    zoom.x = x - (x - zoom.x) * next / zoom.scale;
    zoom.y = y - (y - zoom.y) * next / zoom.scale;
    zoom.scale = next;
    placePicture();
}

function zoomBy(factor, x, y) {
    const next = zoom.scale * factor;
    if (next < 1.05) resetZoom();
    else zoomTo(next, x, y);
}

function moveZoom(x, y) {
    zoom.x += x;
    zoom.y += y;
    placePicture();
}

// At normal size a sideways drag changes product. Once enlarged, a drag only
// moves the picture, so the two never compete.
function startGestures(stage) {
    const fingers = new Map();
    let gesture = null;
    let lastTap = null;

    const fromMiddle = point => {
        const box = stage.getBoundingClientRect();
        return { x: point.x - box.left - box.width / 2, y: point.y - box.top - box.height / 2 };
    };
    const pinchOf = () => {
        const [a, b] = [...fingers.values()];
        return { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, middle: fromMiddle({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) };
    };

    stage.addEventListener('pointerdown', event => {
        if (event.target.closest('button') || event.button) return;
        try { stage.setPointerCapture(event.pointerId); } catch (error) { /* finger already lifted */ }
        fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (fingers.size === 1) {
            // Swipes from the very edge belong to the tablet's own Back gesture.
            const nearEdge = event.clientX < 20 || event.clientX > window.innerWidth - 20;
            gesture = { type: zoom.scale > 1 ? 'pan' : 'undecided', nearEdge, startX: event.clientX, startY: event.clientY, time: event.timeStamp, moved: false };
        } else if (fingers.size === 2) {
            placePicture();
            gesture = { type: 'pinch', moved: true, last: pinchOf() };
        }
    });

    stage.addEventListener('pointermove', event => {
        const finger = fingers.get(event.pointerId);
        if (!finger || !gesture) return;
        const moveX = event.clientX - finger.x;
        const moveY = event.clientY - finger.y;
        finger.x = event.clientX;
        finger.y = event.clientY;

        if (gesture.type === 'pinch' && fingers.size >= 2) {
            const now = pinchOf();
            zoom.x += now.middle.x - gesture.last.middle.x;
            zoom.y += now.middle.y - gesture.last.middle.y;
            zoomTo(zoom.scale * now.distance / gesture.last.distance, now.middle.x, now.middle.y);
            gesture.last = now;
            return;
        }
        const dx = event.clientX - gesture.startX;
        const dy = event.clientY - gesture.startY;
        if (Math.hypot(dx, dy) > 10) gesture.moved = true;
        if (gesture.type === 'pan') moveZoom(moveX, moveY);
        if (gesture.type === 'undecided' && gesture.moved) {
            gesture.type = Math.abs(dx) > Math.abs(dy) && !gesture.nearEdge ? 'swipe' : 'ignored';
        }
        if (gesture.type === 'swipe') {
            const blocked = byId(dx < 0 ? 'nextButton' : 'previousButton').disabled;
            placePicture(blocked ? dx / 5 : dx);
        }
    });

    const finish = event => {
        if (!fingers.delete(event.pointerId) || !gesture) return;
        if (fingers.size) {
            // One finger left after a pinch: it may move the picture, never swipe.
            gesture = { type: zoom.scale > 1 ? 'pan' : 'ignored', moved: true, startX: event.clientX, startY: event.clientY };
            return;
        }
        const { type, moved, startX, time } = gesture;
        gesture = null;
        if (type === 'pinch' || type === 'pan' || type === 'ignored') {
            if (zoom.scale < 1.05) resetZoom();
        }
        if (type === 'swipe') {
            const dx = event.clientX - startX;
            const far = Math.abs(dx) > Math.min(110, stage.clientWidth * 0.18);
            const quick = Math.abs(dx) > 36 && Math.abs(dx) / (event.timeStamp - time) > 0.4;
            const changed = event.type === 'pointerup' && (far || quick) && step(dx < 0 ? 1 : -1);
            if (!changed) placePicture();
        }
        if (moved || event.type !== 'pointerup') return;

        const tap = { x: event.clientX, y: event.clientY, time: event.timeStamp };
        if (lastTap && tap.time - lastTap.time < 320 && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 40) {
            const point = fromMiddle(tap);
            if (zoom.scale > 1) resetZoom();
            else zoomTo(2.5, point.x, point.y);
            lastTap = null;
        } else {
            lastTap = tap;
        }
    };
    stage.addEventListener('pointerup', finish);
    stage.addEventListener('pointercancel', finish);

    // Without this, the browser ignores a tap on a button straight after a quick swipe.
    stage.addEventListener('touchmove', event => event.preventDefault(), { passive: false });

    stage.addEventListener('wheel', event => {
        if (event.ctrlKey) {
            event.preventDefault();
            const point = fromMiddle({ x: event.clientX, y: event.clientY });
            zoomBy(Math.exp(-event.deltaY / 200), point.x, point.y);
        } else if (zoom.scale > 1) {
            event.preventDefault();
            moveZoom(-event.deltaX, -event.deltaY);
        }
    }, { passive: false });
}

// ======================================
// FULL SCREEN
// ======================================
const fullScreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;

function startFullScreen() {
    byId('fullScreenButton').hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(type => document.addEventListener(type, () => {
        const active = Boolean(fullScreenElement());
        byId('fullScreenButton').querySelector('span').textContent = active ? 'Exit full screen' : 'Full screen';
        byId('fullScreenButton').querySelector('use').setAttribute('href', active ? '#i-exit-full' : '#i-full');
        document.querySelectorAll('[data-only-when-full]').forEach(button => { button.hidden = !active; });
    }));
}

async function toggleFullScreen() {
    const root = document.documentElement;
    try {
        if (fullScreenElement()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch (error) {
        byId('announcer').textContent = 'Full screen is not available';
    }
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
