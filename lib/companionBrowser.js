'use strict';

// WhatsApp withholds view-once media from web-browser linked devices, but sends
// it to Android companions. WhatsApp answers a pairing-code request from an
// Android identity with bad-request, so QR links register as Android and code
// links as a web browser. A linked session keeps the identity it registered with.
// Set VV_ANDROID=false to link QR sessions as a web browser too.
const WEB = ['Mac OS', 'Safari', '17.4.1'];
const ANDROID = ['SONIC PRO', 'Android', ''];

// viaQr is undefined on reconnects, which keep the identity already chosen.
function companionBrowser(creds, viaQr) {
    if (!creds.account && viaQr !== undefined) {
        creds.androidCompanion = viaQr && process.env.VV_ANDROID !== 'false';
    }
    return creds.androidCompanion ? ANDROID : WEB;
}

module.exports = companionBrowser;
