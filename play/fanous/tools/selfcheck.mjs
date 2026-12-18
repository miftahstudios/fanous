/**
 * Run the determinism self-check in Node.
 * node play/fanous/tools/selfcheck.mjs
 */

import { runDeterminismCheck } from '../src/determinism.js';

const result = runDeterminismCheck();
console.log(`steps:        ${result.steps}`);
console.log(`inputs:       ${result.inputs}`);
console.log(`score:        ${result.score}`);
console.log(`dates:        ${result.datesCollected}`);
console.log(`lanterns:     ${result.lives}`);
console.log(`night:        ${result.night}`);
console.log(`status:       ${result.result.status}`);
console.log(`player:       ${JSON.stringify(result.result.player)}`);
console.log(`shadows:      ${JSON.stringify(result.result.shadows)}`);
if (result.ok) {
  console.log('\nDETERMINISM OK — both replays are identical.');
  process.exit(0);
}
console.error('\nDETERMINISM FAILED');
for (const d of result.differences) console.error('  ' + d);
process.exit(1);
