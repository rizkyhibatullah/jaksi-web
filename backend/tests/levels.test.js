import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveLevel } from '../src/services/levels.service.js';

test('level nasabah mengikuti ambang nilai setoran valid', () => {
  const bronze = resolveLevel(0, 0);
  assert.equal(bronze.current.key, 'bronze');
  assert.equal(bronze.next.key, 'silver');
  assert.equal(bronze.total_amount, 0);
  assert.equal(bronze.progress_percentage, 0);
  assert.equal(bronze.remaining_amount, 1_000_000);

  const silver = resolveLevel(1_000_000, 1);
  assert.equal(silver.current.key, 'silver');
  assert.equal(silver.next.key, 'gold');
  assert.equal(silver.progress_percentage, 0);
  assert.equal(silver.remaining_amount, 9_000_000);

  const gold = resolveLevel(10_000_000, 2);
  assert.equal(gold.current.key, 'gold');
  assert.equal(gold.next.key, 'platinum');
  assert.equal(gold.progress_percentage, 0);
  assert.equal(gold.remaining_amount, 15_000_000);

  const platinum = resolveLevel(25_000_000, 3);
  assert.equal(platinum.current.key, 'platinum');
  assert.equal(platinum.next.key, 'diamond');
  assert.equal(platinum.progress_percentage, 0);
  assert.equal(platinum.remaining_amount, 25_000_000);

  const diamond = resolveLevel(50_000_000, 4);
  assert.equal(diamond.current.key, 'diamond');
  assert.equal(diamond.next, null);
  assert.equal(diamond.progress_percentage, 100);
  assert.equal(diamond.remaining_amount, 0);
});
