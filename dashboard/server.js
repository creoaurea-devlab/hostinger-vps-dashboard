const { bootstrap } = require('./src');

bootstrap().catch(err => {
  console.error('\n  Failed to start:', err.message, '\n');
  process.exit(1);
});
