'use strict';

// WhatsApp withholds view-once media from web-browser linked devices, but sends
// it to Android companions. The choice is made when a number is linked and kept
// in its creds, so sessions linked earlier keep the identity they registered with.
// Set VV_ANDROID=false to link new numbers as a web browser again.
const WEB = ['Mac OS', 'Safari', '17.4.1'];
const ANDROID = ['SONIC PRO', 'Android', ''];

function companionBrowser(creds) {
    if (!creds.account) creds.androidCompanion = process.env.VV_ANDROID !== 'false';
    return creds.androidCompanion ? ANDROID : WEB;
}

module.exports = companionBrowser;
