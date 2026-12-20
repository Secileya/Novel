'use strict';
// Retire the command as well as the old remote installer. Never read credentials.
if (require.main === module) {
  console.error('Automatic installation is retired. See HANDOFF_CURRENT.md.');
  process.exitCode = 1;
}
