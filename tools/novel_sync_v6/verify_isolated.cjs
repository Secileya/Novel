'use strict';
// The former bidirectional package is retired. Only the status files are valid.
if (require.main === module) require('./build.cjs').run(process.argv.slice(2));
