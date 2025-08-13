const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

function readLeads(csvPath) {
  return new Promise((resolve, reject) => {
    const rows = [];
    fs.createReadStream(csvPath)
      .pipe(csv())
      .on('data', (data) => rows.push(data))
      .on('end', () => resolve(rows))
      .on('error', (err) => reject(err));
  });
}

module.exports = { readLeads };
