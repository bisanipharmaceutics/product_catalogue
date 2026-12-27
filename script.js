// ======================================
// PRODUCT DATA (SPECIALITY → PRODUCTS)
// ======================================
const data = {
    "Physician": [
        "Apihope", "Betacef", "Biscal", "Bispan", "Cefbis O", "Cuffex",
        "Cuffex T", "Emprovit", "Ferich XT", "GIKool", "Inflecheck",
        "Inflecheck SP", "Inflecheck T", "Leehope 500", "Levohope M",
        "Mefebis DS", "Nutrihope", "Nutrihope Gold", "Pericalm",
        "Picosulf Syrup", "Pirobis", "Rabihope 20", "Rabihope DSR",
        "Rabihope L", "Relaxfull", "Telmihope 40", "Telmihope AM",
        "Telmihope H", "Vertihope"
    ],

    "General Practitioner": [
        "Apihope", "Betacef", "Biscal", "Bispan", "Cefbis O", "Cuffex",
        "Cuffex T", "Emprovit", "Ferich XT", "GIKool", "Inflecheck",
        "Inflecheck SP", "Inflecheck T", "Leehope 500", "Levohope M",
        "Mefebis DS", "Nutrihope", "Nutrihope Gold", "Pericalm",
        "Picosulf Syrup", "Pirobis", "Rabihope 20", "Rabihope DSR",
        "Rabihope L", "Relaxfull", "Telmihope 40", "Telmihope AM",
        "Telmihope H", "Vertihope"
    ],

    "Pediatrician": [
        "Apihope", "Betacef", "Biscal", "Cuffex",
        "Cuffex T", "Emprovit", "Levohope M",
        "Mefebis DS", "Nutrihope"
    ],

    "Orthopedic": [
        "Betacef", "Biscal", "Bispan", "Cefbis O", "Emprovit",
        "GIKool", "Inflecheck", "Inflecheck SP", "Inflecheck T",
        "Leehope 500", "Nutrihope", "Nutrihope Gold",
        "Pericalm", "Picosulf Syrup", "Pirobis",
        "Rabihope 20", "Rabihope DSR", "Rabihope L", "Relaxfull"
    ],

    "Gynaecologist": [
        "Apihope", "Betacef", "Biscal", "Bispan", "Cefbis O",
        "Cuffex", "Cuffex T", "Emprovit", "Ferich XT",
        "GIKool", "Inflecheck", "Inflecheck SP",
        "Leehope 500", "Levohope M", "Nutrihope",
        "Nutrihope Gold", "Picosulf Syrup",
        "Rabihope 20", "Rabihope DSR", "Rabihope L"
    ],

    "Dentist": [
        "Bispan", "GIKool", "Inflecheck",
        "Pirobis", "Rabihope 20", "Rabihope DSR"
    ]
};

// Picture files and their sizes come from images.js (see tools/convert-images.js).

// ======================================
// STATE
// ======================================
const showAllProducts = new URLSearchParams(window.location.search).get('view') === 'all';

let allProducts = [];       // every name on the All Products screen
let foundProducts = [];     // the names matching the current search
let viewerProducts = [];    // the names listed beside the open product
let viewerContext = '';     // speciality name, or "All Products"

// Screens stack: the page underneath stays as it was (search text, results,
// scroll position) and is only made invisible while another screen covers it.
const openScreens = [];

const byId = id => document.getElementById(id);

// ======================================
// START
// ======================================
document.addEventListener('DOMContentLoaded', () => {
    byId('searchInput').addEventListener('input', () => {
        handleSearch();
        window.scrollTo(0, 0);
    });
    byId('backBtn').addEventListener('click', () => {
        window.location.href = 'categories.html';
    });
    document.addEventListener('click', handleClick);
    document.addEventListener('error', handleImageError, true);

    if (showAllProducts) {
        showAllProductsPage();
    } else {
        showSpecialitiesPage();
    }
});

function handleClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    const { action, name } = target.dataset;
    if (action === 'speciality') openSpeciality(name, target);
    if (action === 'product') openProduct(name, target);
    if (action === 'switch') showProduct(name);
    if (action === 'close') closeScreen();
    if (action === 'clear-search') clearSearch();
}

// ======================================
// SPECIALITIES PAGE
// ======================================
function showSpecialitiesPage() {
    byId('pageTitle').textContent = 'Speciality';

    byId('main').innerHTML = `
        <ul class="speciality-grid">
            ${Object.keys(data).map(name => `
                <li>
                    <button type="button" class="card" data-action="speciality" data-name="${escapeHtml(name)}">
                        ${imageTag(name, 'thumb', '')}
                        <span class="card-name">${escapeHtml(name)}</span>
                        <span class="card-count">${data[name].length} products</span>
                    </button>
                </li>
            `).join('')}
        </ul>
    `;
}

// ======================================
// ALL PRODUCTS PAGE AND SEARCH
// ======================================
function showAllProductsPage() {
    byId('pageTitle').textContent = 'All Products';
    byId('backBtn').hidden = false;
    byId('searchBox').hidden = false;

    allProducts = [...new Set(Object.values(data).flat())].sort();
    handleSearch();
}

function handleSearch() {
    const text = byId('searchInput').value.trim();
    foundProducts = allProducts.filter(name => name.toLowerCase().includes(text.toLowerCase()));

    const count = foundProducts.length;
    byId('resultCount').textContent = `${count} ${count === 1 ? 'product' : 'products'}`;

    if (!count) {
        byId('main').innerHTML = `
            <div class="empty-state">
                <h2>No product called “${escapeHtml(text)}”</h2>
                <p>Check the spelling, or type only the first few letters.</p>
                <button type="button" class="button primary" data-action="clear-search">Show all products</button>
            </div>
        `;
        return;
    }

    byId('main').innerHTML = `
        <ul class="product-grid">
            ${foundProducts.map(name => `
                <li>
                    <button type="button" class="card" data-action="product" data-name="${escapeHtml(name)}">
                        ${imageTag(name, 'thumb', '')}
                        <span class="card-name">${escapeHtml(name)}</span>
                    </button>
                </li>
            `).join('')}
        </ul>
    `;
}

function clearSearch() {
    byId('searchInput').value = '';
    handleSearch();
    byId('searchInput').focus();
}

// ======================================
// SCREENS THAT COVER THE PAGE
// ======================================
function openScreen(id, opener) {
    const below = openScreens.length ? byId(openScreens[openScreens.length - 1].id) : byId('page');
    below.classList.add('covered');
    document.body.classList.add('screen-open');
    openScreens.push({ id, below, opener });
    byId(id).hidden = false;
}

function closeScreen() {
    const { id, below, opener } = openScreens.pop();
    byId(id).hidden = true;
    byId(id).innerHTML = '';
    below.classList.remove('covered');
    document.body.classList.toggle('screen-open', openScreens.length > 0);
    opener.focus({ preventScroll: true });
}

function screenHeader(title, subtitle) {
    return `
        <header class="screen-header">
            <a class="button" href="index.html">${icon('home')}Home</a>
            <img class="screen-logo" src="assets/bisani_pharmaceutics_logo_without_caption.png"
                 alt="Bisani Pharmaceutics" width="831" height="283">
            <div class="screen-title">
                <h1 tabindex="-1">${escapeHtml(title)}</h1>
                <p>${escapeHtml(subtitle)}</p>
            </div>
            <button type="button" class="button primary" data-action="close">${icon('close')}Close</button>
        </header>
    `;
}

// ======================================
// SPECIALITY SCREEN (illustration and product names)
// ======================================
function openSpeciality(name, opener) {
    viewerContext = name;
    viewerProducts = data[name];

    byId('specialityScreen').innerHTML = `
        ${screenHeader(name, `${viewerProducts.length} products`)}
        <div class="speciality-body">
            <div class="speciality-picture">${imageTag(name, 'full', '')}</div>
            <ul class="name-list">
                ${viewerProducts.map(product => `
                    <li>
                        <button type="button" data-action="product" data-name="${escapeHtml(product)}">${escapeHtml(product)}</button>
                    </li>
                `).join('')}
            </ul>
        </div>
    `;
    openScreen('specialityScreen', opener);
    byId('specialityScreen').querySelector('h1').focus();
}

// ======================================
// PRODUCT SCREEN
// ======================================
function openProduct(name, opener) {
    if (showAllProducts) {
        viewerContext = 'All Products';
        viewerProducts = foundProducts;
    }

    byId('productScreen').innerHTML = `
        ${screenHeader(name, viewerContext)}
        <div class="product-body">
            <div class="product-picture"></div>
            <nav aria-label="Products">
                <ul class="name-list">
                    ${viewerProducts.map(product => `
                        <li>
                            <button type="button" data-action="switch" data-name="${escapeHtml(product)}">${escapeHtml(product)}</button>
                        </li>
                    `).join('')}
                </ul>
            </nav>
        </div>
    `;
    openScreen('productScreen', opener);
    showProduct(name);
    byId('productScreen').querySelector('h1').focus();
}

function showProduct(name) {
    const screen = byId('productScreen');
    screen.querySelector('h1').textContent = name;

    // A new element, so the previous product never shows under the new name
    // while the next picture is loading.
    screen.querySelector('.product-picture').innerHTML = imageTag(name, 'full', `${name} product page`);

    screen.querySelectorAll('.name-list button').forEach(button => {
        if (button.dataset.name === name) {
            button.setAttribute('aria-current', 'true');
            button.scrollIntoView({ block: 'nearest' });
        } else {
            button.removeAttribute('aria-current');
        }
    });
}

// ======================================
// PICTURES
// ======================================
function imageTag(name, size, alt) {
    const image = images[name] && images[name][size];
    if (!image) return missingPicture(name);

    const lazy = size === 'thumb' ? 'loading="lazy"' : '';
    return `<img src="${escapeHtml(image.src)}" alt="${escapeHtml(alt)}" data-picture="${escapeHtml(name)}"
                 width="${image.width}" height="${image.height}" decoding="async" ${lazy}>`;
}

function missingPicture(name) {
    return `<span class="missing-picture">Picture of ${escapeHtml(name)} not available</span>`;
}

function handleImageError(event) {
    const name = event.target.dataset && event.target.dataset.picture;
    if (name) event.target.outerHTML = missingPicture(name);
}

function icon(name) {
    const shapes = {
        home: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
        close: '<path d="M5 5l14 14M19 5L5 19"/>'
    };
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${shapes[name]}</svg>`;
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
