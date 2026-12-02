import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const { ANDHRA_PRADESH_ATLAS } = await import(
  'file://' + path.join(root, 'frontend/src/utils/masterAtlasAP.js').replace(/\\/g, '/')
);
const { TELANGANA_ATLAS } = await import(
  'file://' + path.join(root, 'frontend/src/utils/masterAtlasTG.js').replace(/\\/g, '/')
);

// 1. Verify exact district and place counts across AP + Telangana
assert.equal(ANDHRA_PRADESH_ATLAS.length, 26, 'Expected 26 Andhra Pradesh districts');
assert.equal(TELANGANA_ATLAS.length, 33, 'Expected 33 Telangana districts');

const apSpots = ANDHRA_PRADESH_ATLAS.reduce((sum, d) => sum + (d.spots?.length || 0), 0);
const tgSpots = TELANGANA_ATLAS.reduce((sum, d) => sum + (d.spots?.length || 0), 0);
assert.equal(apSpots, 312, 'Expected 312 Andhra Pradesh spots');
assert.equal(tgSpots, 334, 'Expected 334 Telangana spots');
assert.equal(apSpots + tgSpots, 646, 'Expected 646 total places across 59 districts');

// 2. Verify no hardcoded credentials, static OTP bypasses, or fake UI copy remain
const bannedSecrets = [
  'agent@123',
  'GlobetrotterAdmin@2026',
  'GateInspector@APTG2026',
  'WelcomeExplorer@2026',
  '37AAAAA0000A1Z5',
  '9296050995',
];

const bannedFrontendCopy = [
  'Razorpay Demo',
  'Demo Mode',
  'Direct UPI QR',
  'Enter UPI Transaction ID',
];

function walkFiles(dir, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'target' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      results.push(full);
    }
  }
  return results;
}

const frontendFiles = [
  ...walkFiles(path.join(root, 'frontend/src'), ['.js', '.jsx']),
  ...walkFiles(path.join(root, 'frontend/public'), ['.js', '.html']),
];

const sourceFiles = [
  ...frontendFiles,
  ...walkFiles(path.join(root, 'backend/src/main'), ['.java', '.yml']),
];

for (const file of sourceFiles) {
  const text = fs.readFileSync(file, 'utf8');
  for (const secret of bannedSecrets) {
    assert.ok(!text.includes(secret), `Forbidden hardcoded string "${secret}" found in ${file}`);
  }
}

for (const file of frontendFiles) {
  const text = fs.readFileSync(file, 'utf8');
  for (const copy of bannedFrontendCopy) {
    assert.ok(!text.includes(copy), `Deprecated UI copy "${copy}" found in ${file}`);
  }
}

// 3. Verify _worker.js uses active Gemini models and avoids deprecated 1.5 models
const workerText = fs.readFileSync(path.join(root, 'frontend/public/_worker.js'), 'utf8');
assert.ok(!workerText.includes('gemini-1.5-flash'), '_worker.js must not reference deprecated gemini-1.5-flash');
assert.ok(workerText.includes('gemini-2.5-flash'), '_worker.js should configure gemini-2.5-flash');

// 4. Verify PaymentProcessingModal uses the 5-second pass checkout flow
const paymentModalText = fs.readFileSync(
  path.join(root, 'frontend/src/components/PaymentProcessingModal.jsx'),
  'utf8',
);
assert.ok(paymentModalText.includes('secondsLeft'), 'PaymentProcessingModal must track 5-second countdown state');
assert.ok(paymentModalText.includes('Payment Done'), 'PaymentProcessingModal must display Payment Done upon completion');

console.log(`Invariants verified: ${ANDHRA_PRADESH_ATLAS.length + TELANGANA_ATLAS.length} districts, ${apSpots + tgSpots} places, 0 forbidden strings.`);
