'use strict';

// WhatsApp withholds view-once media from web-browser linked devices, but sends
// it to Android companions. WhatsApp answers a pairing-code request from an
// Android identity with bad-request, so QR links register as Android and code
// links as a web browser. A linked session keeps the identity it registered with.
// A code-linked session is switched to Android after it has connected once; if
// WhatsApp refuses that, it goes back to the web identity and stays linked.
// Set VV_ANDROID=false to keep every session on the web identity.
const WEB = ['Mac OS', 'Safari', '17.4.1'];
const ANDROID = ['SONIC PRO', 'Android', ''];

// viaQr is undefined on reconnects, which keep the identity already chosen.
function companionBrowser(creds, viaQr) {
    if (!creds.account && viaQr !== undefined) {
        creds.androidCompanion = viaQr && process.env.VV_ANDROID !== 'false';
    }
    return creds.androidCompanion ? ANDROID : WEB;
}

const SWITCH_DELAY_MS = 20000;

// Call when the connection opens. isCurrent() says the socket is still the live one.
async function onOpen(sock, creds, saveCreds, isCurrent, delayMs = SWITCH_DELAY_MS) {
    if (creds.androidTrial) {
        delete creds.androidTrial;
        delete creds.androidFailures;
        await saveCreds();
        console.log('[VV] Reconnected as an Android companion');
        return;
    }
    if (process.env.VV_ANDROID === 'false' || !creds.account || creds.androidCompanion || creds.androidRejected) return;
    // Give the first login time to finish syncing keys before dropping it.
    setTimeout(async () => {
        if (!isCurrent()) return;
        creds.androidCompanion = true;
        creds.androidTrial = true;
        await saveCreds();
        console.log('[VV] Linked. Reconnecting as an Android companion for view-once');
        sock.end(new Error('Reconnecting as Android companion'));
    }, delayMs).unref?.();
}

// Call when the connection closes. Returns true if the Android identity was
// given up, in which case the close must not be treated as a logout.
async function onClose(creds, saveCreds, statusCode) {
    if (!creds.androidTrial || statusCode === 515) return false;
    creds.androidFailures = (creds.androidFailures || 0) + 1;
    if (![401, 403, 405].includes(statusCode) && creds.androidFailures < 3) return false;
    creds.androidCompanion = false;
    creds.androidRejected = true;
    delete creds.androidTrial;
    delete creds.androidFailures;
    await saveCreds();
    console.warn(`[VV] WhatsApp refused the Android identity (code=${statusCode}); staying on web`);
    return true;
}

module.exports = companionBrowser;
module.exports.onOpen = onOpen;
module.exports.onClose = onClose;
