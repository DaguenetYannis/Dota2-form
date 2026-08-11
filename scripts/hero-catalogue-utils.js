const fs = require('fs');
const path = require('path');

const sourceFolder = path.resolve('data', 'source');
const generatedFolder = path.resolve('data', 'generated');
const publicFolder = path.resolve('public', 'dota2heroes');
const sourceFileName = 'opendota-heroes.json';
const generatedFileName = 'heroes.json';
const provenanceFileName = 'heroes.provenance.json';
const diagnosticsFileName = 'heroes.diagnostics.json';
const imageManifestFileName = 'manifest.csv';

const sourceUrl =
  'https://raw.githubusercontent.com/odota/dotaconstants/master/build/heroes.json';
const sourceName = 'OpenDota hero constants';
const canonicalDisplayNameOverrides = {
  obsidian_destroyer: 'Outworld Destroyer',
};
const supportedSizes = {
  small: { folder: '59x33', suffix: '_sb.png' },
  large: { folder: '205x115', suffix: '_lg.png' },
  full: { folder: '256x144', suffix: '_full.png' },
};
const manifestFolderAliases = {
  small: '59x33',
  large: '205x115',
  full: '256x144',
};

function normalizePrimaryAttribute(value) {
  switch (value) {
    case 'str':
      return 'strength';
    case 'agi':
      return 'agility';
    case 'int':
      return 'intelligence';
    case 'all':
      return 'universal';
    default:
      throw new Error(`Unexpected primary_attr ${value}`);
  }
}

function resolveImageUrl(assetSlug, size, manifest = readImageManifest()) {
  const manifestUrl = manifest.get(`${assetSlug}:${size}`);
  if (manifestUrl) {
    return manifestUrl;
  }

  const { folder, suffix } = supportedSizes[size];
  const relativePath = path.join(folder, `${assetSlug}${suffix}`);
  const absolutePath = path.join(publicFolder, relativePath);
  if (fs.existsSync(absolutePath)) {
    return `/dota2heroes/${folder}/${assetSlug}${suffix}`;
  }
  return null;
}

function buildHeroCatalogue(source) {
  const imageManifest = readImageManifest();
  const heroes = Object.values(source)
    .map((hero) => {
      const assetSlug = hero.name.replace(/^npc_dota_hero_/, '');
      return {
        id: assetSlug,
        dotaId: hero.id,
        internalName: hero.name,
        displayName:
          canonicalDisplayNameOverrides[assetSlug] ?? hero.localized_name,
        primaryAttribute: normalizePrimaryAttribute(hero.primary_attr),
        assetSlug,
        isActive: true,
        imageSmallUrl: resolveImageUrl(assetSlug, 'small', imageManifest),
        imageLargeUrl: resolveImageUrl(assetSlug, 'large', imageManifest),
        imageFullUrl: resolveImageUrl(assetSlug, 'full', imageManifest),
      };
    })
    .sort((left, right) => left.dotaId - right.dotaId);

  const duplicateBuckets = heroes.reduce((acc, hero) => {
    const key = hero.dotaId;
    acc[key] = acc[key] || [];
    acc[key].push(hero);
    return acc;
  }, {});

  const duplicateIds = Object.entries(duplicateBuckets)
    .filter(([, values]) => values.length > 1)
    .map(([id, values]) => ({
      id: Number(id),
      heroes: values.map((hero) => hero.id),
    }));

  return { heroes, duplicateIds };
}

function computeDiagnostics(heroes) {
  const matchedImageCount = heroes.filter(
    (hero) => hero.imageSmallUrl && hero.imageLargeUrl && hero.imageFullUrl,
  ).length;
  const missingImageCount = heroes.length - matchedImageCount;

  const assetSlugs = new Set(heroes.map((hero) => hero.assetSlug));
  const referencedAssetPaths = new Set(
    heroes
      .flatMap((hero) => [
        hero.imageSmallUrl,
        hero.imageLargeUrl,
        hero.imageFullUrl,
      ])
      .filter(Boolean)
      .map((url) => url.replace(/^\/dota2heroes\//, '').replaceAll('/', path.sep)),
  );
  const orphanFiles = [];

  Object.values(supportedSizes).forEach(({ folder, suffix }) => {
    const folderPath = path.join(publicFolder, folder);
    if (!fs.existsSync(folderPath)) {
      return;
    }
    const files = fs.readdirSync(folderPath);
    files.forEach((file) => {
      const relativePath = path.join(folder, file);
      if (referencedAssetPaths.has(relativePath)) {
        return;
      }
      const slug = file.slice(0, -suffix.length);
      if (!file.endsWith(suffix) || !assetSlugs.has(slug)) {
        orphanFiles.push(relativePath);
      }
    });
  });

  return {
    totalHeroes: heroes.length,
    matchedImageCount,
    missingImageCount,
    orphanAssetCount: orphanFiles.length,
    orphanAssets: orphanFiles,
  };
}

function readSourceFile() {
  const filePath = path.join(sourceFolder, sourceFileName);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Cached source file not found: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readImageManifest() {
  const filePath = path.join(publicFolder, imageManifestFileName);
  if (!fs.existsSync(filePath)) {
    return new Map();
  }

  const rows = fs
    .readFileSync(filePath, 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map(parseCsvRow);

  const manifest = new Map();
  rows.forEach((row) => {
    const [slug, , format, width, height, manifestPath] = row;
    if (!slug || !format || !manifestPath) {
      return;
    }
    const supported = supportedSizes[format];
    if (!supported) {
      throw new Error(`Unsupported image manifest format: ${format}`);
    }
    const expected = supportedSizes[format];
    if (
      Number(width) !== Number(expected.folder.split('x')[0]) ||
      Number(height) !== Number(expected.folder.split('x')[1])
    ) {
      throw new Error(
        `Unexpected dimensions for ${slug} ${format}: ${width}x${height}`,
      );
    }

    const normalizedPath = normalizeManifestPath(manifestPath);
    const absolutePath = path.join(publicFolder, normalizedPath);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Manifest image file does not exist: ${manifestPath}`);
    }
    manifest.set(
      `${slug}:${format}`,
      `/dota2heroes/${normalizedPath.replaceAll(path.sep, '/')}`,
    );
  });

  return manifest;
}

function normalizeManifestPath(manifestPath) {
  const parts = manifestPath.split(/[\\/]/);
  const [folder, ...rest] = parts;
  const normalizedFolder = manifestFolderAliases[folder] ?? folder;
  return path.join(normalizedFolder, ...rest);
}

function parseCsvRow(row) {
  const values = [];
  let value = '';
  let quoted = false;

  for (const char of row) {
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === ',' && !quoted) {
      values.push(value);
      value = '';
      continue;
    }
    value += char;
  }
  values.push(value);
  return values.map((item) => item.trim());
}

function writeGeneratedFiles(catalogue, diagnostics, provenance) {
  fs.mkdirSync(generatedFolder, { recursive: true });
  fs.writeFileSync(
    path.join(generatedFolder, generatedFileName),
    JSON.stringify({ schemaVersion: '1.0', heroes: catalogue }, null, 2) + '\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(generatedFolder, diagnosticsFileName),
    JSON.stringify(diagnostics, null, 2) + '\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(generatedFolder, provenanceFileName),
    JSON.stringify(provenance, null, 2) + '\n',
    'utf8',
  );
}

module.exports = {
  sourceFolder,
  generatedFolder,
  publicFolder,
  sourceFileName,
  generatedFileName,
  provenanceFileName,
  diagnosticsFileName,
  sourceUrl,
  sourceName,
  supportedSizes,
  imageManifestFileName,
  normalizePrimaryAttribute,
  resolveImageUrl,
  readImageManifest,
  buildHeroCatalogue,
  computeDiagnostics,
  readSourceFile,
  writeGeneratedFiles,
};
