// The name offered when a circuit is saved out.
//
// It is the tab's own name, so a folder of exported circuits can be told
// apart. A tab can be called anything a person can type; a file cannot.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TABS, exportFileName, renameTab, createTab, getAllTabs } from '../src/sim.js';

describe('a circuit is saved under the name on its tab', () => {
  test('the name as it reads, with .json on the end', () => {
    assert.equal(exportFileName('Half Adder'), 'Half Adder.json');
    assert.equal(exportFileName('Circuit 1'), 'Circuit 1.json');
  });

  test('tidied of spare whitespace', () => {
    assert.equal(exportFileName('  spaced  out  '), 'spaced out.json');
  });

  test('without the characters a file system refuses', () => {
    assert.equal(exportFileName('bad/name:here?'), 'badnamehere.json');
    assert.equal(exportFileName('a<b>c"d|e*f\\\\g'), 'abcdefg.json');
  });

  test('and without a leading or trailing dot', () => {
    // One names a hidden file; the other is not allowed at all on Windows.
    assert.equal(exportFileName('.hidden'), 'hidden.json');
    assert.equal(exportFileName('ends.'), 'ends.json');
  });

  test('a name that survives none of that falls back to a plain one', () => {
    for (const nothing of ['', '   ', '...', '/\\\\:*?', null, undefined]) {
      assert.equal(exportFileName(nothing), 'circuit.json', JSON.stringify(nothing));
    }
  });

  test('a very long name is cut to something a file system will take', () => {
    const name = exportFileName('x'.repeat(300));
    assert.ok(name.length <= 65, `${name.length} characters`);
    assert.ok(name.endsWith('.json'));
  });

  test('it follows the tab when the tab is renamed', () => {
    const id = createTab('First Name');
    renameTab(id, 'Full Adder');

    const tab = getAllTabs().find((t) => t.id === id);
    assert.equal(tab.name, 'Full Adder');
    assert.equal(exportFileName(TABS.tabs[id].name), 'Full Adder.json');
  });
});
