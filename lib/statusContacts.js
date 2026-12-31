'use strict';

/**
 * Contacts of one linked account, used as the audience of its status posts.
 * Kept in that account's session folder so paired numbers never share contacts.
 */
const fs = require('fs');
const path = require('path');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');

const isPerson = (jid) => /@(s\.whatsapp\.net|lid)$/.test(jid || '') && !jid.startsWith('0@');

function trackStatusContacts(sock, sessionFolder) {
    const file = path.join(sessionFolder, 'status-contacts.json');
    let jids = new Set();
    try { jids = new Set(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch {}

    let timer = null;
    const save = () => {
        timer = null;
        try { fs.writeFileSync(file, JSON.stringify([...jids])); }
        catch (error) { console.error('[status contacts] save failed:', error.message); }
    };
    const add = (...candidates) => {
        for (const candidate of candidates) {
            if (!candidate) continue;
            const jid = jidNormalizedUser(candidate);
            if (!isPerson(jid) || jids.has(jid)) continue;
            jids.add(jid);
            if (!timer) { timer = setTimeout(save, 2000); timer.unref?.(); }
        }
    };
    const addContacts = (contacts = []) => {
        for (const c of contacts) add(c.phoneNumber || c.id);
    };

    // contacts.upsert carries the phone's saved address book.
    sock.ev.on('contacts.upsert', addContacts);
    sock.ev.on('messaging-history.set', ({ contacts, chats }) => {
        addContacts(contacts?.filter((c) => c.name));
        add(...(chats || []).map((chat) => chat.id));
    });
    // People who message privately, for accounts whose address book has not synced.
    sock.ev.on('messages.upsert', ({ messages }) => {
        for (const m of messages || []) {
            if (!m.key?.fromMe && isPerson(m.key?.remoteJid)) add(m.key.remoteJidAlt || m.key.remoteJid);
        }
    });

    let synced = false;
    // The address book is only sent once at linking, so ask for a full copy again.
    async function syncAddressBook() {
        if (synced) return;
        try {
            await sock.authState.keys.set({ 'app-state-sync-version': { critical_unblock_low: null } });
            await sock.resyncAppState(['critical_unblock_low'], false);
            await new Promise((resolve) => setTimeout(resolve, 1500));
            synced = true;
        } catch (error) {
            console.error('[status contacts] address book sync failed:', error.message);
        }
    }

    async function audience() {
        await syncAddressBook();
        const me = jidNormalizedUser(sock.user.id);
        const list = new Set();
        for (const jid of jids) {
            let resolved = jid;
            if (jid.endsWith('@lid')) {
                const phone = await sock.signalRepository?.lidMapping?.getPNForLID(jid).catch(() => null);
                if (phone) resolved = jidNormalizedUser(phone);
            }
            if (resolved !== jidNormalizedUser(sock.user.lid || '')) list.add(resolved);
        }
        list.delete(me);
        if (!list.size) throw new Error('No contacts found yet. Wait a minute for WhatsApp to sync, then try again.');
        return [...list, me];
    }

    return { audience };
}

module.exports = { trackStatusContacts };
