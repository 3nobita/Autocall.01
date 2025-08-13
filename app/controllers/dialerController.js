
//app/controllers/dialerController
const config = require('config');
const amiService = require('../services/amiService');
const { readLeads } = require('../services/csvService');
const PQueue = require('p-queue').default;
const { sleep } = require('../utils/rateLimiter');

const SIP_PREFIX = config.get('sipPeerPrefix');
const GAP_MS = config.get('gapBetweenCallsMs');
const PARALLEL = config.get('parallel');

async function runCampaign() {
  const leads = await readLeads(config.get('leadsCsv'));
  if (!leads || leads.length === 0) {
    console.log('No leads found');
    return;
  }

  const queue = new PQueue({ concurrency: PARALLEL });

  await amiService.connect();

  let idx = 0;
  for (const row of leads) {
    idx++;
    const phoneRaw = (row.phone || row.number || row.mobile || Object.values(row)[0] || '').toString().trim();
    const phone = phoneRaw.replace(/[^0-9\+]/g, '');
    if (!phone) continue;

    queue.add(async () => {
      try {
        const channel = `${SIP_PREFIX}${phone}`;
        console.log(`[${idx}] Originating: ${phone}`);
        const res = await amiService.originateViaChannel(channel);
        console.log(`[${idx}] Sent originate for ${phone} ->`, res && res.message ? res.message : res);
      } catch (err) {
        console.error('Originate error for', phone, err.message || err);
      }
      await sleep(GAP_MS);
    });
  }

  await queue.onIdle();
  console.log('Campaign finished.');
}

module.exports = { runCampaign };
