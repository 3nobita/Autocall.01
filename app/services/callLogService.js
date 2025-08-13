// app/services/callLogService.js
const fs = require('fs');
const path = require('path');
const csvPath = path.resolve(__dirname, '../../data/call-logs.csv');

function ensureHeader() {
  if (!fs.existsSync(csvPath)) {
    const header = 'timestamp,phone,uniqueid,event,result,duration,raw\n';
    fs.writeFileSync(csvPath, header);
  }
}

function logEvent({ phone = '', uniqueid = '', event = '', result = '', duration = '', raw = '' }) {
  ensureHeader();
  const ts = new Date().toISOString();
  const line = `${ts},"${phone}","${uniqueid}","${event}","${result}","${duration}","${(raw || '').replace(/"/g, '\'')}"\n`;
  fs.appendFile(csvPath, line, (err) => {
    if (err) console.error('Failed to write call log:', err);
  });
}

module.exports = { logEvent };
