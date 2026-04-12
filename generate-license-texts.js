import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const LOCK_PATH = path.join(ROOT, 'package-lock.json');
const DEFAULT_OUTPUT_PATH = path.join(ROOT, 'public', 'oss-licenses.txt');

function extractPackageNameFromLockPath(pkgPath) {
  // Examples:
  // node_modules/react -> react
  // node_modules/@scope/pkg -> @scope/pkg
  // node_modules/a/node_modules/b -> b
  // node_modules/a/node_modules/@scope/pkg -> @scope/pkg
  const all = [...pkgPath.matchAll(/(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)/g)];
  if (!all.length) return null;
  return all[all.length - 1][1];
}

function findLicenseText(packageDir, fallbackLicense) {
  if (!fs.existsSync(packageDir)) {
    return `License type: ${fallbackLicense || 'Unknown'}\n(Package directory not found)`;
  }

  const files = fs.readdirSync(packageDir);
  const candidate = files.find((f) => /^licen[cs]e(\.|$)/i.test(f) || /^copying(\.|$)/i.test(f));
  if (!candidate) {
    return `License type: ${fallbackLicense || 'Unknown'}\n(License file not found in package directory)`;
  }

  return fs.readFileSync(path.join(packageDir, candidate), 'utf8');
}

function generateFullLicenseFile(outputPath = DEFAULT_OUTPUT_PATH) {
  if (!fs.existsSync(LOCK_PATH)) {
    throw new Error(`package-lock.json not found: ${LOCK_PATH}`);
  }

  const lock = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8'));
  const packages = lock.packages || {};
  const processed = new Set();
  const sections = [];

  for (const [pkgPath, info] of Object.entries(packages)) {
    if (!pkgPath || !info || !info.version) continue;

    const name = extractPackageNameFromLockPath(pkgPath);
    if (!name) continue;

    const depKey = `${name}@${info.version}`;
    // npm lockfile marks dev-only packages with info.dev = true
    if (info.dev === true) continue;
    if (processed.has(depKey)) continue;
    processed.add(depKey);

    const packageDir = path.join(ROOT, pkgPath);
    const licenseText = findLicenseText(packageDir, info.license);

    sections.push({
      name,
      version: info.version,
      license: info.license || 'Unknown',
      text: licenseText,
    });
  }

  sections.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));

  let output = '';
  output += 'VIDI STUDIO - OPEN SOURCE LICENSES AND COPYRIGHT NOTICES\n';
  output += '==============================================================\n\n';
  output += 'This file contains the license notices and copyright information for all\n';
  output += 'third-party libraries used in the production build of this service.\n\n';

  for (const sec of sections) {
    output += '------------------------------------------------------------------------------\n';
    output += `Package: ${sec.name} (v${sec.version})\n`;
    output += `License: ${sec.license}\n`;
    output += '------------------------------------------------------------------------------\n\n';
    output += `${sec.text}\n\n`;
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, output, 'utf8');
  console.log(`Generated ${sections.length} package notices -> ${outputPath}`);
}

const outArg = process.argv[2] ? path.resolve(ROOT, process.argv[2]) : DEFAULT_OUTPUT_PATH;
generateFullLicenseFile(outArg);
