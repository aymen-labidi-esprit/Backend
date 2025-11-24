const test = require('node:test');
const assert = require('node:assert');

const {
  hacherMotDePasse,
  comparerMotDePasse,
  genererCodeReinitialisation
} = require('../utils/securite');

test('Hachage deterministe pour le meme mot de passe', () => {
  const hash1 = hacherMotDePasse('Secret123');
  const hash2 = hacherMotDePasse('Secret123');
  const hash3 = hacherMotDePasse('AutreMotDePasse');

  assert.strictEqual(hash1, hash2, 'Deux hachages identiques sont attendus');
  assert.notStrictEqual(hash1, hash3, 'Un mot de passe different doit produire un autre hash');
});

test('Comparaison de mot de passe en clair avec hash', () => {
  const hash = hacherMotDePasse('MonPassword');
  assert.ok(comparerMotDePasse('MonPassword', hash), 'Le mot de passe doit correspondre');
  assert.ok(!comparerMotDePasse('MotIncorrect', hash), 'Un mot de passe incorrect doit echouer');
});

test('Code de reinitialisation a 6 chiffres', () => {
  const code = genererCodeReinitialisation();
  assert.strictEqual(code.length, 6, 'Le code doit faire exactement 6 chiffres');
  assert.match(code, /^[0-9]{6}$/, 'Le code doit etre numerique');
});
