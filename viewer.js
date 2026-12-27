/*
 * The picture on the product screen: fitting it, zoom, swipe, and hiding the
 * buttons. script.js decides which product is shown.
 */

// x and y are how far the middle of the picture is from the middle of the screen.
const zoom = { scale: 1, x: 0, y: 0, max: 4 };
const picture = { width: 0, height: 0 };    // size on screen before zooming, 0 without a picture
let room = {};                              // see measureRoom
const fingers = new Map();                  // on the picture now, by pointer id
let gesture = null;                         // what those fingers are doing
let lastTap = null;
let tapTimer = 0;
let loadingTimer = 0;
let hintTimer = 0;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function startStage() {
    new ResizeObserver(resetZoom).observe(byId('stage'));
    startGestures(byId('stage'));
}

// ---------- Hiding everything but the picture ----------
const controlsHidden = () => byId('productScreen').classList.contains('bare');

function showControls(show) {
    if (show !== controlsHidden()) return;
    glide(() => {
        byId('productScreen').classList.toggle('bare', !show);
        measureRoom();
        if (zoom.scale > 1) placePicture();
        else resetZoom();
    });
    clearTimeout(hintTimer);
    byId('hiddenHint').hidden = show;
    if (!show) {
        hintTimer = setTimeout(() => { byId('hiddenHint').hidden = true; }, 3000);
        if (document.activeElement.closest('.control')) byId('stage').focus({ preventScroll: true });
    }
    describeStage();
}

function describeStage() {
    const { name } = findProduct(route.product);
    byId('stage').setAttribute('aria-label', `Picture of ${name}. ${controlsHidden() ? 'Show' : 'Hide'} the buttons`);
}

function closePicture() {
    clearTimeout(loadingTimer);
    forgetTap();
    stopMotion();
    byId('sheet').innerHTML = '';
    byId('pictureProblem').hidden = true;
    byId('loadingNote').hidden = true;
}

function showPicture(direction) {
    const product = findProduct(route.product);
    const image = pictureOf(product);
    closePicture();
    resetZoom();
    if (!image) {
        byId('pictureProblem').hidden = false;
        byId('pictureProblem').querySelector('p').textContent = 'No picture has been added for this product yet.';
        byId('pictureProblem').querySelector('button').hidden = true;
        showControls(true);
        return;
    }

    // The small picture fills the place until the sharp one arrives.
    const sheet = byId('sheet');
    sheet.innerHTML = `<div class="crop${direction ? (direction > 0 ? ' from-right' : ' from-left') : ''}">
        <img src="${escapeHtml(image.thumb.src)}" alt="">
        <img src="${escapeHtml(image.full.src)}" alt="" draggable="false">
    </div>`;
    const [small, full] = sheet.querySelectorAll('img');
    small.onerror = () => { small.hidden = true; };
    // Pictures go on loading after the next product is shown. Theirs is then no
    // longer the news of this screen.
    full.onload = () => {
        if (!full.isConnected) return;
        clearTimeout(loadingTimer);
        byId('loadingNote').hidden = true;
        small.hidden = true;
    };
    full.onerror = () => {
        if (!full.isConnected) return;
        clearTimeout(loadingTimer);
        full.hidden = true;
        byId('loadingNote').hidden = true;
        byId('pictureProblem').hidden = false;
        byId('pictureProblem').querySelector('p').textContent = 'The picture did not load. Check the connection.';
        byId('pictureProblem').querySelector('button').hidden = false;
        showControls(true);
    };
    if (!full.complete) loadingTimer = setTimeout(() => { byId('loadingNote').hidden = false; }, 600);
}

// The part of the screen the buttons leave free, measured from its middle. Kept,
// because measuring during every movement of a finger slows the picture down. It
// only changes with the screen size, the hidden buttons and zooming.
function measureRoom() {
    const stage = byId('stage');
    const box = byId('room');
    room = {
        width: box.offsetWidth,
        height: box.offsetHeight,
        x: box.offsetLeft + box.offsetWidth / 2 - stage.clientWidth / 2,
        y: box.offsetTop + box.offsetHeight / 2 - stage.clientHeight / 2
    };
}

function markZoomed(zoomed) {
    const screen = byId('productScreen');
    if (zoomed === screen.classList.contains('zoomed')) return;
    screen.classList.toggle('zoomed', zoomed);
    byId('enlargeButton').setAttribute('aria-label', zoomed ? 'Show the whole picture' : 'Enlarge');
    byId('enlargeButton').querySelector('use').setAttribute('href', zoomed ? '#i-fit' : '#i-enlarge');
    measureRoom();
}

// Back to the whole picture, as large as the screen allows.
function resetZoom() {
    if (route.screen !== 'product') return;
    markZoomed(false);
    measureRoom();
    const { full } = pictureOf(findProduct(route.product)) || { full: { width: 0, height: 0 } };
    const fit = full.width ? Math.min(room.width / full.width, room.height / full.height) : 1;
    picture.width = full.width * fit;
    picture.height = full.height * fit;
    byId('sheet').style.width = `${picture.width}px`;
    byId('sheet').style.height = `${picture.height}px`;
    Object.assign(zoom, { scale: 1, x: room.x, y: room.y, max: Math.min(8, Math.max(4, 2 / fit)) });
    placePicture();
}

function placePicture(swipe = 0) {
    markZoomed(zoom.scale > 1);
    // A larger picture always covers the room, a smaller one always stays inside it.
    const keepInside = (value, middle, size, space) => {
        const reach = Math.abs(size * zoom.scale - space) / 2;
        return Math.max(middle - reach, Math.min(middle + reach, value));
    };
    zoom.x = keepInside(zoom.x, room.x, picture.width, room.width);
    zoom.y = keepInside(zoom.y, room.y, picture.height, room.height);
    byId('sheet').style.transform =
        `translate(-50%, -50%) translate(${zoom.x + swipe}px, ${zoom.y}px) scale(${zoom.scale})`;
}

function stopMotion() {
    byId('sheet').getAnimations().forEach(animation => animation.cancel());
}

// Moves smoothly from where the picture is now to where "change" puts it.
function glide(change) {
    const sheet = byId('sheet');
    const before = sheet.getBoundingClientRect();
    stopMotion();
    change();
    if (reducedMotion.matches || !before.width || !picture.width) return;
    const stage = byId('stage');
    const x = before.left + before.width / 2 - stage.clientWidth / 2;
    const y = before.top + before.height / 2 - stage.clientHeight / 2;
    sheet.animate([
        { transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${before.width / picture.width})` },
        { transform: sheet.style.transform }
    ], { duration: 280, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
}

// Keeps the point under the fingers in place. x and y are measured from the middle.
function zoomTo(scale, x = 0, y = 0) {
    if (!picture.width) return;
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

// Double tap: enlarges the tapped place. On a spread of two pages it stays on the
// tapped page, so the gap between the pages is never in the middle.
function zoomToTap(x, y) {
    const { splitAt } = findProduct(route.product);
    const gap = splitAt && zoom.x + (splitAt - 0.5) * picture.width;
    zoomTo(2.5, x, y);
    if (splitAt) showPage(x < gap ? 0 : splitAt, x < gap ? splitAt : 1);
}

function toggleZoom() {
    glide(zoom.scale > 1 ? resetZoom : zoomToFirstPage);
}

// The Enlarge button: the left page fills the width, from its top.
function zoomToFirstPage() {
    if (!picture.width) return;
    const { splitAt = 0.5 } = findProduct(route.product);
    zoomTo(Math.max(1.5, byId('stage').clientWidth / (picture.width * splitAt)));
    zoom.y = room.y + Math.max(0, (picture.height * zoom.scale - room.height) / 2);
    showPage(0, splitAt);
}

// Slides sideways until the page between "from" and "to" (0 to 1) fills the view.
function showPage(from, to) {
    const width = picture.width * zoom.scale;
    const atLeftEdge = room.x - room.width / 2 - (from - 0.5) * width;
    const atRightEdge = room.x + room.width / 2 - (to - 0.5) * width;
    zoom.x = (to - from) * width < room.width
        ? (atLeftEdge + atRightEdge) / 2
        : Math.max(atRightEdge, Math.min(atLeftEdge, zoom.x));
    placePicture();
}

function moveZoom(x, y) {
    zoom.x += x;
    zoom.y += y;
    placePicture();
}

// A single tap acts after a short wait. Pressing a button in that time cancels it.
function forgetTap() {
    clearTimeout(tapTimer);
    lastTap = null;
}

// At normal size a sideways drag changes product. Once enlarged, a drag only
// moves the picture, so the two never compete.
function startGestures(stage) {
    const fromMiddle = point => {
        const box = stage.getBoundingClientRect();
        return { x: point.x - box.left - box.width / 2, y: point.y - box.top - box.height / 2 };
    };
    const pinchOf = () => {
        const [a, b] = [...fingers.values()];
        return { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, middle: fromMiddle({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) };
    };

    stage.addEventListener('pointerdown', event => {
        if (event.button || isSecondTap(event)) return;
        clearTimeout(tapTimer);
        stopMotion();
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
        if (fingers.size > 1) {
            // A third finger, or a palm, came off: the pinch goes on with the others.
            gesture = { type: 'pinch', moved: true, last: pinchOf() };
            return;
        }
        if (fingers.size) {
            // One finger left after a pinch: it may move the picture, never swipe.
            gesture = { type: zoom.scale > 1 ? 'pan' : 'ignored', moved: true, startX: event.clientX, startY: event.clientY };
            return;
        }
        const { type, moved, startX, time } = gesture;
        gesture = null;
        if (type === 'pinch' || type === 'pan' || type === 'ignored') {
            if (zoom.scale < 1.05) glide(resetZoom);
        }
        if (type === 'swipe') {
            const dx = event.clientX - startX;
            const far = Math.abs(dx) > Math.min(110, stage.clientWidth * 0.18);
            const quick = Math.abs(dx) > 36 && Math.abs(dx) / (event.timeStamp - time) > 0.4;
            const changed = event.type === 'pointerup' && (far || quick) && step(dx < 0 ? 1 : -1);
            if (!changed) glide(placePicture);
        }
        if (moved || event.type !== 'pointerup') return;

        const tap = { x: event.clientX, y: event.clientY, time: event.timeStamp };
        if (lastTap && tap.time - lastTap.time < 300 && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 40) {
            const point = fromMiddle(tap);
            if (picture.width) glide(zoom.scale > 1 ? resetZoom : () => zoomToTap(point.x, point.y));
            lastTap = null;
        } else {
            // One tap hides or shows the buttons, once it is clear no second tap follows.
            lastTap = tap;
            tapTimer = setTimeout(() => showControls(controlsHidden()), 280);
        }
    };
    stage.addEventListener('pointerup', finish);
    stage.addEventListener('pointercancel', finish);

    // Screen readers send a click without a finger.
    stage.addEventListener('click', event => {
        if (!event.detail && !event.pointerType) showControls(controlsHidden());
    });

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
