'use strict';

// WhatsApp withholds view-once media from web-browser linked devices, but sends
// it to Android companions. WhatsApp answers a pairing-code request from an
// Android identity with bad-request, so Android is opt-in (VV_ANDROID=true) and
// only usable for QR linking. A linked session keeps the identity it registered with.
const WEB = ['Mac OS', 'Safari', '17.4.1'];
const ANDROID = ['SONIC PRO', 'Android', ''];

function companionBrowser(creds) {
    if (!creds.account) creds.androidCompanion = process.env.VV_ANDROID === 'true';
    return creds.androidCompanion ? ANDROID : WEB;
}

module.exports = companionBrowser;
