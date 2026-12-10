const { bumpVersion } = require('../lib/version');

const reasonArg = process.argv.find(arg => arg.startsWith('--reason='));
const reason = reasonArg ? reasonArg.split('=').slice(1).join('=') : 'deployment';

bumpVersion(reason, { strictRemote: process.env.REQUIRE_REMOTE_VERSION_COUNTER === 'true' })
  .then(version => {
    console.log(`👑 KING MD V4 - v${version}`);
  })
  .catch(error => {
    console.error('[KING MD version] Deployment version bump failed:', error.message);
    process.exitCode = 1;
  });
