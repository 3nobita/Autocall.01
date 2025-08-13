//app/index.js
const { runCampaign } = require('./controllers/dialerController');
(async () => {
  try {
    console.log('Starting auto-dialer...');
    await runCampaign();
    console.log('Done.');
    process.exit(0);
  } catch (err) {
    console.error('Fatal error', err);
    process.exit(1);
  }
})(); 