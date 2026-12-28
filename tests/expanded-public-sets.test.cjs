const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..', 'KappSight');
const E = require(path.join(root, 'assets', 'embedded.js'));
test('all four bundled public sets load in the homepage and parse cleanly', () => {
  const sources = ['public-sets.js', 'public-drafting-tools.js', 'public-vex-robotics.js'];
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ctx = vm.createContext({ window: {} });
  let previous = -1;
  for (const source of sources) {
    const pos = index.indexOf('assets/' + source);
    assert.ok(pos > previous, source + ' must appear in script order');
    previous = pos;
    vm.runInContext(fs.readFileSync(path.join(root, 'assets', source), 'utf8'), ctx);
  }
  assert.ok(index.indexOf('assets/setup.js') > previous);
  const sets = ctx.window.KAPPSIGHT_PUBLIC_SETS;
  assert.equal(sets.length, 4);
  const expected = { 'studio-equipment': 16, 'computer-hardware': 8, 'drafting-tools': 30, 'vex-robotics': 30 };
  for (const set of sets) {
    assert.equal(set.count, expected[set.id]);
    assert.equal(typeof set.description, 'string');
    if (set.id === 'computer-hardware') {
      assert.equal(set.demo, true);
      delete expected[set.id];
      continue;
    }
    const result = E.parse(set.csvText);
    assert.equal(result.errors.length, 0, set.id);
    assert.equal(result.warnings.length, 0, set.id);
    assert.equal(result.answers.length, set.count, set.id);
    assert.equal(result.meta.totalPhotos, set.count, set.id);
    delete expected[set.id];
  }
  assert.deepEqual(expected, {});
});
