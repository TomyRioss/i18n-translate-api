#!/usr/bin/env node
const https = require('https');
const fs = require('fs');
const path = require('path');
const { argv } = require('process');

const API = 'https://i18n-translate.bubbly-devourer.workers.dev';
const args = argv.slice(2);

if (args.includes('--help') || args.includes('-h') || args.length < 1) {
  console.log(`
  i18n-translate - Translate i18n JSON using AI

  Usage:
    i18n-translate <source> <targets> <file>

  Examples:
    i18n-translate en es,fr ./messages/en.json
    i18n-translate --source en --targets es,fr,de -f ./en/common.json -o ./output
  `);
  process.exit(0);
}

let sourceLang = 'en', targets = [], filePath = '', outDir = '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--source' || args[i] === '-s') sourceLang = args[++i];
  else if (args[i] === '--targets' || args[i] === '-t') targets = (args[++i] || '').split(',');
  else if (args[i] === '--file' || args[i] === '-f') filePath = args[++i];
  else if (args[i] === '--out' || args[i] === '-o') outDir = args[++i];
  else if (!filePath && args[i].endsWith('.json')) filePath = args[i];
  else if (!targets.length && args[i].includes(',')) targets = args[i].split(',');
  else if (i === 0) sourceLang = args[i];
}
if (!filePath || !targets.length) { console.error('Error: file and targets required'); process.exit(1); }

const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const outBase = outDir || path.dirname(filePath);

const body = JSON.stringify({ sourceLang, targetLangs: targets, messages: data });
const req = https.request(API, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
  let raw = '';
  res.on('data', c => raw += c);
  res.on('end', () => {
    try {
      const result = JSON.parse(raw);
      if (!result.results) throw new Error(result.error || 'API error');
      Object.entries(result.results).forEach(([lang, translation]) => {
        const outPath = path.join(outBase, path.basename(filePath).replace(sourceLang, lang));
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, JSON.stringify(translation, null, 2));
        console.log(`  ✓ ${lang}`);
      });
    } catch (e) { console.error('Error:', e.message); process.exit(1); }
  });
});
req.on('error', e => { console.error('Error:', e.message); process.exit(1); });
req.write(body);
req.end();
