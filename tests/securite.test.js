const test = require('node:test');
const assert = require('node:assert');

const {
  hacherMotDePasse,
  comparerMotDePasse,
  genererCodeReinitialisation,
  genererToken,
  verifierToken
} = require('../utils/securite');

test('Hachage deterministe pour le meme mot de passe (bcrypt salt handled internally)', async () => {
  const hash1 = await hacherMotDePasse('Secret123');
  const hash2 = await hacherMotDePasse('Secret123');

  // Bcrypt generates different salts, so hashes won't be identical strings,
  // but they should both be valid hashes.
  assert.ok(hash1.length > 0);
  assert.ok(hash2.length > 0);
  assert.notStrictEqual(hash1, hash2, 'Bcrypt doit générer des sels différents');
});

test('Comparaison de mot de passe en clair avec hash', async () => {
  const hash = await hacherMotDePasse('MonPassword');
  const isMatch = await comparerMotDePasse('MonPassword', hash);
  assert.ok(isMatch, 'Le mot de passe doit correspondre');

  const isNotMatch = await comparerMotDePasse('MotIncorrect', hash);
  assert.ok(!isNotMatch, 'Un mot de passe incorrect doit echouer');
});

test('Code de reinitialisation a 6 chiffres', () => {
  const code = genererCodeReinitialisation();
  assert.strictEqual(code.length, 6, 'Le code doit faire exactement 6 chiffres');
  assert.match(code, /^[0-9]{6}$/, 'Le code doit etre numerique');
});

test('Génération et vérification de token JWT', () => {
  const user = {
    _id: '507f1f77bcf86cd799439011',
    email: 'test@example.com',
    username: 'testuser',
    role: 'user',
    language: 'fr'
  };

  const token = genererToken(user);
  assert.ok(token, 'Le token doit être généré');

  const decoded = verifierToken(token);
  assert.ok(decoded, 'Le token doit être valide');
  assert.strictEqual(decoded.email, user.email);
  assert.strictEqual(decoded.role, user.role);
});

test('Vérification de token invalide', () => {
  const invalidToken = 'invalid.token.string';
  const decoded = verifierToken(invalidToken);
  assert.strictEqual(decoded, null, 'Un token invalide doit retourner null');
});
