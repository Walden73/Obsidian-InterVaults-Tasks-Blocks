import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function readText(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function readJson(relPath) {
  return JSON.parse(readText(relPath));
}

test('manifest.json est valide et contient tous les champs Obsidian requis', () => {
  const manifest = readJson('manifest.json');
  const requiredFields = [
    'id',
    'name',
    'version',
    'minAppVersion',
    'description',
    'author',
    'authorUrl',
    'isDesktopOnly',
  ];

  for (const field of requiredFields) {
    assert.ok(field in manifest, `Champ manquant dans manifest.json : ${field}`);
  }
  assert.match(manifest.id, /^[a-z0-9-]+$/, 'id doit être en minuscules avec tirets');
  assert.ok(manifest.name.trim().length > 0, 'name ne doit pas être vide');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/, 'version doit respecter le format X.Y.Z');
  assert.equal(typeof manifest.isDesktopOnly, 'boolean');
});

test('package.json est valide et aligné avec manifest.json', () => {
  const manifest = readJson('manifest.json');
  const pkg = readJson('package.json');

  assert.equal(pkg.name, manifest.id, 'package.json name doit correspondre à manifest.json id');
  assert.equal(pkg.version, manifest.version, 'package.json version doit correspondre à manifest.json version');
});

test('les fichiers de build et de style existent et ne sont pas vides', () => {
  for (const file of ['main.js', 'styles.css', 'manifest.json']) {
    const stat = fs.statSync(path.join(root, file));
    assert.ok(stat.size > 0, `${file} ne doit pas être vide`);
  }
});

test('l10n.ts définit les 5 langues avec exactement les mêmes clés de traduction', () => {
  const src = readText('l10n.ts');
  const langs = ['en', 'fr', 'it', 'es', 'de'];

  const keysByLang = {};
  for (let i = 0; i < langs.length; i++) {
    const lang = langs[i];
    const startMatch = src.match(new RegExp(`\\b${lang}:\\s*\\{`));
    assert.ok(startMatch, `Bloc de langue manquant dans l10n.ts : ${lang}`);
    const startIdx = startMatch.index + startMatch[0].length;
    const endIdx = i + 1 < langs.length
      ? src.indexOf(`${langs[i + 1]}:`, startIdx)
      : src.indexOf('export ', startIdx);
    const block = src.slice(startIdx, endIdx > -1 ? endIdx : src.length);
    const keys = [...block.matchAll(/^\s*([A-Z0-9_]+)\s*:/gm)].map((m) => m[1]);
    keysByLang[lang] = keys;
  }

  const expected = [...new Set(keysByLang.en)].sort();
  assert.ok(expected.length > 50, 'en doit contenir les clés de traduction');

  for (const lang of langs.slice(1)) {
    const actual = [...new Set(keysByLang[lang])].sort();
    const missing = expected.filter((k) => !actual.includes(k));
    const extra = actual.filter((k) => !expected.includes(k));
    assert.deepEqual(missing, [], `Clés manquantes dans la langue "${lang}"`);
    assert.deepEqual(extra, [], `Clés en trop dans la langue "${lang}"`);
  }
});

test('tous les médias référencés dans README.md existent dans le dépôt', () => {
  const readme = readText('README.md');
  const refs = [...readme.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(refs.length > 0, 'README.md doit référencer au moins un média');

  for (const ref of refs) {
    if (/^https?:\/\//.test(ref)) continue;
    const target = path.join(root, ref);
    assert.ok(fs.existsSync(target), `Média manquant référencé dans README.md : ${ref}`);
  }
});

test('aucune référence à l\'ancien nom ne subsiste dans les fichiers principaux', () => {
  const files = ['manifest.json', 'package.json', 'main.ts', 'l10n.ts', 'README.md', 'LICENSE'];
  const forbidden = /simple[-_ ]tasks[-_ ]blocks|simple-tasks-blocks-advanced/i;

  for (const file of files) {
    const content = readText(file);
    assert.doesNotMatch(content, forbidden, `Ancien nom trouvé dans ${file}`);
  }
});

test('LICENSE contient une vraie licence MIT', () => {
  const license = readText('LICENSE');
  assert.match(license, /^MIT License/);
  assert.match(license, /Walden73/);
});
