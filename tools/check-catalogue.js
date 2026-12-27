/*
 * Checks the product list and tells you, in plain words, what needs attention.
 * It changes nothing.
 *
 *   node tools/check-catalogue.js
 *
 * Run it after editing products.js or adding pictures, before publishing.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const PRODUCT_LINES = ['id', 'name', 'composition', 'form', 'picture', 'aliases', 'specialities', 'splitAt', 'variants'];
const VARIANT_LINES = ['name', 'composition', 'form', 'notListedFor'];

const problems = [];
const report = text => problems.push(text);
const exists = file => fs.existsSync(path.join(ROOT, file));
const isText = value => typeof value === 'string' && value.trim() !== '';
const isEntry = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function load(file, names) {
    try {
        return vm.runInNewContext(`${fs.readFileSync(path.join(ROOT, file), 'utf8')}\n;({ ${names.join(', ')} })`, {}, { filename: file });
    } catch (error) {
        const line = (String(error.stack).match(new RegExp(`${file.replace('.', '\\.')}:(\\d+)`)) || [])[1];
        report(`${file} cannot be read at all, so the catalogue would not open. `
            + (line ? `Look at line ${line} and the line above it for` : 'Look for')
            + ' a missing quote, comma or bracket.');
        return null;
    }
}

// How a product is called in the messages, even if its name or id is missing.
function label(entry, position) {
    return isText(entry.name) ? `"${entry.name}"` : isText(entry.id) ? `the product with id "${entry.id}"` : `product number ${position + 1} in the list`;
}

function checkRepeats(entries, field, kind, result) {
    const seen = new Set();
    entries.filter(isEntry).map(entry => entry[field]).filter(isText).forEach(value => {
        const key = value.trim().toLowerCase();
        if (seen.has(key)) report(`Two ${kind} have the same ${field}, "${value}". ${result}`);
        seen.add(key);
    });
}

function checkPicture(entry, who, images, size) {
    if (!isText(entry.picture)) return report(`${who} has no picture. Add a "picture" line with the name of its picture.`);
    const image = Object.hasOwn(images, entry.picture) && images[entry.picture];
    if (image && image[size] && image.thumb) {
        [image[size], image.thumb].filter(file => !exists(file.src))
            .forEach(file => report(`${who}: the picture file ${file.src} is missing. Run "node tools/convert-images.js" again.`));
        return;
    }
    const similar = Object.keys(images).find(name => name.toLowerCase() === entry.picture.trim().toLowerCase());
    if (similar) return report(`${who}: the picture is called "${similar}", but products.js says "${entry.picture}". Capitals and spaces must match.`);
    if (exists(`assets/${entry.picture}.jpeg`)) return report(`${who}: its picture is in the assets folder but not prepared for the site yet. Run "node tools/convert-images.js".`);
    const other = ['jpg', 'JPG', 'JPEG', 'png', 'PNG', 'webp'].find(ending => exists(`assets/${entry.picture}.${ending}`));
    if (other) return report(`${who}: its picture ends in ".${other}". Save it as a JPEG named "${entry.picture}.jpeg", then run "node tools/convert-images.js".`);
    report(`${who}: there is no picture called "${entry.picture}". Check the spelling, or put "${entry.picture}.jpeg" in the assets folder.`);
}

function checkLines(entry, who, known) {
    Object.keys(entry).filter(line => !known.includes(line))
        .forEach(line => report(`${who} has a line called "${line}", which the site does not know. Is it a spelling mistake?`));
    ['name', 'composition', 'form'].filter(line => entry[line] !== undefined && typeof entry[line] !== 'string')
        .forEach(line => report(`${who}: the text after "${line}" must be between "quotes".`));
}

function checkSpecialityNames(names, who, line, known) {
    if (names === undefined) return;
    if (!Array.isArray(names)) return report(`${who}: "${line}" must be a list in [square brackets].`);
    names.filter(name => !known.includes(name)).forEach(name =>
        report(`${who} is listed under "${name}", which is not one of the specialities. Use exactly: ${known.join(', ')}.`));
}

function checkProduct(product, position, specialityNames, images) {
    if (!isEntry(product)) return report(`Product number ${position + 1} in the list is empty or damaged. Look for a double comma or a missing { bracket.`);
    const who = label(product, position);
    if (!isText(product.id)) report(`${who} has no id. Give it a short code of its own, such as "new-product".`);
    else if (!/^[a-z0-9-]+$/.test(product.id)) report(`${who}: the id "${product.id}" should only have small letters, numbers and hyphens.`);
    if (!isText(product.name)) report(`${who} has no name.`);
    checkLines(product, who, PRODUCT_LINES);
    checkPicture(product, who, images, 'full');
    if (!Array.isArray(product.specialities) || !product.specialities.length) report(`${who} is not listed under any speciality, so it only appears in All Products.`);
    checkSpecialityNames(product.specialities, who, 'specialities', specialityNames);
    if (product.aliases !== undefined && !Array.isArray(product.aliases)) report(`${who}: "aliases" must be a list in [square brackets].`);
    if (product.splitAt !== undefined && !(product.splitAt > 0 && product.splitAt < 1)) report(`${who}: "splitAt" must be a number between 0 and 1, such as 0.5.`);
    if (product.variants === undefined) return;
    if (!Array.isArray(product.variants) || !Array.from(product.variants).every(isEntry)) return report(`${who}: "variants" must be a list of { entries } in [square brackets].`);
    product.variants.forEach((variant, number) => {
        checkLines(variant, `${who}, variant ${number + 1}`, VARIANT_LINES);
        checkSpecialityNames(variant.notListedFor, `${who}, variant ${number + 1}`, 'notListedFor', specialityNames);
    });
}

function checkOfflineList() {
    try {
        if (require('./update-offline-list.js').isUpToDate()) return;
        report('The offline file list is out of date, so tablets would not notice your changes. Run "node tools/update-offline-list.js".');
    } catch (error) {
        report(`A file the site needs is missing: ${path.relative(ROOT, error.path || '') || error.message}`);
    }
}

function main() {
    const data = load('products.js', ['catalogueDate', 'specialities', 'products']);
    const pictures = load('images.js', ['images']);
    let count = 0;

    if (data && pictures) {
        // From another context, so Array.isArray works but the prototypes differ.
        const specialities = Array.from(data.specialities);
        const products = Array.from(data.products);
        count = products.length;
        const names = specialities.filter(isEntry).map(speciality => speciality.name);

        if (!isText(data.catalogueDate)) report('The date of the product list (catalogueDate) is empty.');
        specialities.forEach((speciality, position) => {
            if (!isEntry(speciality)) return report(`Speciality number ${position + 1} is empty or damaged. Look for a double comma.`);
            const who = `The speciality ${isText(speciality.name) ? `"${speciality.name}"` : `number ${position + 1}`}`;
            if (!isText(speciality.id)) report(`${who} has no id.`);
            if (!isText(speciality.name)) report(`${who} has no name.`);
            checkPicture(speciality, who, pictures.images, 'thumb');
        });
        checkRepeats(specialities, 'id', 'specialities', 'Each needs an id of its own.');
        products.forEach((product, position) => checkProduct(product, position, names, pictures.images));
        checkRepeats(products, 'id', 'products', 'Each needs an id of its own, or links open the wrong one.');
        checkRepeats(products, 'name', 'products', 'Is one of them a copy that was not changed yet?');
    }
    checkOfflineList();

    if (!problems.length) return console.log(`Everything is in order: ${count} products checked.`);
    console.log(`${problems.length} ${problems.length === 1 ? 'thing needs' : 'things need'} attention:\n`);
    problems.forEach((problem, number) => console.log(`${number + 1}. ${problem.replace(/^the /, 'The ')}`));
    process.exitCode = 1;
}

main();
