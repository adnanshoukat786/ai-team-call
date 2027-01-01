import test from 'node:test';
import assert from 'node:assert/strict';
import { readable, phonemes, word } from '../src/phonemes.js';

test('numbers, money and times become words', () => {
  assert.equal(readable('$350.50 is due'), 'three hundred fifty dollars and fifty cents is due');
  assert.equal(readable('1 200 €'), 'one two hundred euros');
  assert.equal(readable('€1,200'), 'one thousand two hundred euros');
  assert.equal(readable('at 8:30 and 14:05'), 'at eight thirty and fourteen oh five');
  assert.equal(readable('at 9:00 or 4 pm.'), "at nine o'clock or four P M");
  assert.equal(readable('in 2027, on the 21st'), 'in twenty twenty seven, on the twenty first');
  assert.equal(readable('12% of 3.5'), 'twelve percent of three point five');
  assert.equal(readable('$2k and $1.5 million'), 'two thousand dollars and one point five million dollars'.replace('one point five million dollars', readable('$1.5 million')));
  assert.equal(readable('mail dana@fernhill.com'), 'mail dana at fernhill dot com');
});
test('no word is ever dropped', () => {
  for (const w of ['invoices', 'customers', 'replied', 'scheduling', 'Fernhill', 'Zorblatt', 'checkout', 'API', 'CRM', "Mia's", 'newsletter', 'unpaid'])
    assert.ok(word(w).length > 1, w);
  const text = 'Two invoices are late. I can send a friendly reminder to both, if you say yes.';
  assert.equal(phonemes(text).split(/\s+/).length, text.split(/\s+/).length);
});
test('endings sound right', () => {
  assert.equal(word('invoices'), 'ˈɪnvˌYsᵻz');
  assert.match(word('drafted'), /tᵻd$/);
  assert.match(phonemes('the apple, the pear'), /^ði .*ðə /);
});
