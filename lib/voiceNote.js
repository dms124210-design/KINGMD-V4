'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { promisify } = require('util');
const execFileAsync = promisify(require('child_process').execFile);

/** Extract the audio of any audio/video buffer as mono Opus in Ogg, the voice note format. */
async function toVoiceNote(buffer) {
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'vn-'));
    const input = path.join(dir, 'input');
    const output = path.join(dir, 'voice.ogg');
    try {
        await fs.promises.writeFile(input, buffer);
        try {
            await execFileAsync('ffmpeg', [
                '-y', '-i', input, '-vn', '-map', '0:a:0',
                '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '1',
                '-avoid_negative_ts', 'make_zero', '-f', 'ogg', output
            ], { timeout: 180_000, maxBuffer: 10 * 1024 * 1024 });
        } catch (error) {
            if (error.code === 'ENOENT') throw new Error('ffmpeg is not installed on the server.');
            if (/matches no streams/i.test(error.stderr || '')) throw new Error('This file has no sound.');
            console.error('[ffmpeg]', error.stderr || error.message);
            throw new Error('ffmpeg could not convert this file.');
        }
        return await fs.promises.readFile(output);
    } finally {
        await fs.promises.rm(dir, { recursive: true, force: true });
    }
}

module.exports = { toVoiceNote };
