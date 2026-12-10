// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/offline */


/**
 * Register Plunk's service worker (see "sw.js"), which stores Plunk's files so that it runs offline. A new version of
 * Plunk is installed beside the version that controls the page - "onUpdate" is called with the function that updates
 * to it (the new version takes control, and the page is reloaded), for the user to call when they're ready. A page
 * that's shown again looks for a new version - an installed application may be open for days.
 *
 * @async
 * @param {Window} window - The window - its navigator's service worker container, its document, and its location
 * @param {string} url - The service worker's URL
 * @param {function} onUpdate - The function that's called when a new version is installed - with the update function
 * @returns {Promise<?ServiceWorkerRegistration>} The registration - null if there's no service worker
 */
export async function offlineRegister(window, url, onUpdate) {
    const {serviceWorker = null} = window.navigator;
    if (serviceWorker === null) {
        return null;
    }
    let registration;
    try {
        // The service worker and its list of files are the server's, not the browser's cache's
        registration = await serviceWorker.register(url, {'updateViaCache': 'none'});
    } catch {
        return null;
    }

    // A version that's installed while another controls the page is an update - the first version isn't
    const updated = () => onUpdate(() => {
        serviceWorker.addEventListener('controllerchange', () => window.location.reload());
        registration.waiting.postMessage('update');
    });
    if (registration.waiting !== null && serviceWorker.controller !== null) {
        updated();
    }
    registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && serviceWorker.controller !== null) {
                updated();
            }
        });
    });

    // A page that's shown again looks for a new version - offline, there's none
    window.document.addEventListener('visibilitychange', () => {
        if (window.document.visibilityState === 'visible') {
            registration.update().catch(() => null);
        }
    });
    return registration;
}
