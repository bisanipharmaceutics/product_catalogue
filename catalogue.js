/*
 * Reads products.js and images.js for the rest of the site: tidies the entries,
 * finds products, and searches.
 *
 * products.js is edited by hand, so nothing in it is trusted. A damaged entry is
 * repaired or left out, and never stops the others from working.
 * "node tools/check-catalogue.js" explains such mistakes in plain words.
 */
const ALL = 'all';

const catalogue = readCatalogue();      // null when a whole file could not be read

function readCatalogue() {
    if (typeof products === 'undefined' || typeof specialities === 'undefined' || typeof images === 'undefined') return null;
    return {
        specialities: tidyEntries(specialities).map(({ id, name, entry }) => ({ id, name, picture: textOf(entry.picture) })),
        products: tidyEntries(products).map(tidyProduct)
    };
}

// Gives every entry a name and an id of its own. Two products with the same id
// would otherwise send Next round in a circle.
function tidyEntries(entries) {
    const used = new Set();
    return listOf(entries).filter(isEntry).flatMap(entry => {
        const name = textOf(entry.name) || textOf(entry.id);
        if (!name) return [];
        const wanted = textOf(entry.id) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        let id = wanted;
        for (let copy = 2; used.has(id); copy++) id = `${wanted}-${copy}`;
        used.add(id);
        return [{ id, name, entry }];
    });
}

function tidyProduct({ id, name, entry }) {
    const variants = listOf(entry.variants).filter(isEntry);
    const splitAt = Number(entry.splitAt);
    return {
        id,
        name,
        picture: textOf(entry.picture),
        specialities: listOf(entry.specialities).map(textOf),
        splitAt: splitAt > 0 && splitAt < 1 ? splitAt : undefined,
        // Prepared once for search.
        names: [name, ...listOf(entry.aliases), ...variants.map(variant => variant.name)].map(simplify),
        contents: [entry, ...variants].flatMap(part => [part.composition, part.form]).map(simplify)
    };
}

function isEntry(value) {
    return Boolean(value) && typeof value === 'object';
}

function textOf(value) {
    return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}

// One value without its [brackets] counts as a list of one. Array.from also turns
// the hole left by a double comma into a value that isEntry can refuse.
function listOf(value) {
    if (Array.isArray(value)) return Array.from(value);
    return value ? [value] : [];
}

// ======================================
// FINDING
// ======================================
const findProduct = id => catalogue.products.find(product => product.id === id);
const findSpeciality = id => catalogue.specialities.find(speciality => speciality.id === id);
const listName = list => (list === ALL ? 'All Products' : findSpeciality(list).name);

function thumbOf(item) {
    const image = images[item.picture];
    return image && image.thumb;
}

// The large picture, with the small one shown while it loads. Undefined if there is none.
function pictureOf(product) {
    const image = images[product.picture];
    return image && image.full && image.thumb ? image : undefined;
}

function productsFor({ list, q }) {
    const speciality = list !== ALL && findSpeciality(list);
    const inList = speciality
        ? catalogue.products.filter(product => product.specialities.includes(speciality.name))
        : catalogue.products;
    return q ? search(q, inList) : inList;
}

// ======================================
// SEARCH
// ======================================
// "Cefbis-O", "cefbis o" and "CEFBISO" all become "cefbiso".
function simplify(text) {
    return String(text || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function search(q, within) {
    const wanted = simplify(q);
    if (!wanted) return [];
    // One or two letters would match nearly every ingredient, so they only match names.
    const has = (product, text) => product.names.some(name => name.includes(text))
        || (text.length > 2 && product.contents.some(content => content.includes(text)));

    if (catalogue.products.some(product => has(product, wanted))) return within.filter(product => has(product, wanted));

    // Several words in another order, such as "paracetamol aceclofenac".
    const words = q.split(/[^\p{L}\p{N}]+/u).map(simplify).filter(Boolean);
    return within.filter(product => words.every(word => has(product, word)));
}
