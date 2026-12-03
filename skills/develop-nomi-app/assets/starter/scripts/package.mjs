import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { findPackageJSON } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import validator from "./app-package-validator.cjs";

const project = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const output = join(project, "dist");
const packageDirectory = join(output, "package");
const manifestName = "app.manifest.json";
const sdkNames = ["@bobannomi/app-host", "@bobannomi/client"];

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

const portablePath = path => path.split(sep).join("/");

async function findNpmLock() {
  for (let root = project; ; root = dirname(root)) {
    const lock = await readJson(join(root, "package-lock.json")).catch(error => {
      if (error.code === "ENOENT") return undefined;
      throw error;
    });
    const appEntry = portablePath(relative(root, project));
    if (lock && (root === project || Object.hasOwn(lock.packages ?? {}, appEntry))) {
      return { root, packages: lock.packages ?? {} };
    }
    if (dirname(root) === root) return undefined;
  }
}

async function checkSdkVersion(manifest, enterprise) {
  const expected = manifest.sdkVersion;
  if (expected === undefined) {
    if (enterprise) throw new Error(`${manifestName}: sdkVersion is required for enterprise packaging`);
    return;
  }

  const projectPackage = await readJson(join(project, "package.json"));
  const dependencies = { ...projectPackage.dependencies, ...projectPackage.devDependencies, ...projectPackage.optionalDependencies };
  const usedSdkNames = sdkNames.filter(name => Object.hasOwn(dependencies, name));
  if (!usedSdkNames.length) throw new Error(`${manifestName}: sdkVersion requires a declared Nomi SDK dependency`);

  const lock = await findNpmLock();
  for (const name of usedSdkNames) {
    const installedPath = findPackageJSON(name, import.meta.url);
    if (!installedPath) throw new Error(`Cannot resolve the installed SDK ${name} from ${project}`);
    const installed = await readJson(installedPath);
    if (installed.name !== name || installed.version !== expected) {
      throw new Error(`${manifestName}: sdkVersion ${expected} does not match installed ${name} (${installed.name}@${installed.version})`);
    }
    if (lock) {
      const entry = portablePath(relative(lock.root, dirname(installedPath)));
      const locked = lock.packages[entry];
      const version = locked?.link ? lock.packages[locked.resolved]?.version : locked?.version;
      if (version !== expected) {
        throw new Error(`package-lock.json: ${name} is locked to ${version ?? "no version"}, expected sdkVersion ${expected}`);
      }
    }
  }
}

async function inTemporaryDirectory(parent, prefix, work) {
  const directory = await mkdtemp(join(parent, prefix));
  try {
    return await work(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function inspectZip(archive) {
  return inTemporaryDirectory(tmpdir(), "nomi-app-check-", async staging => {
    const checked = await validator.prepareAppArchive(archive, staging);
    try {
      return { manifest: checked.manifest, contentDigest: checked.contentDigest };
    } finally {
      await checked.cleanup();
    }
  });
}

async function check(target, enterprise) {
  const result = (await lstat(target)).isDirectory()
    ? await validator.inspectAppDirectory(target)
    : await inspectZip(target);
  await checkSdkVersion(result.manifest, enterprise);
  console.log(`Verified ${target}`);
}

async function writeZip(directory, archive) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const entries = (await readdir(directory, { recursive: true, withFileTypes: true }))
    .map(entry => ({ path: portablePath(relative(directory, join(entry.parentPath, entry.name))), directory: entry.isDirectory() }))
    .sort((left, right) => left.path < right.path ? -1 : left.path === right.path ? 0 : 1);
  for (const entry of entries) {
    zip.file(entry.path, entry.directory ? null : await readFile(join(directory, entry.path)), {
      createFolders: false,
      date: new Date("2000-01-01T00:00:00Z"),
      dir: entry.directory,
    });
  }
  const content = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", platform: "UNIX" });
  await writeFile(archive, content, { flag: "wx" });
}

async function build(enterprise, pack) {
  const source = await readFile(join(project, manifestName), "utf8");
  const manifest = validator.parseAppManifest(JSON.parse(source));
  await checkSdkVersion(manifest, enterprise);
  await mkdir(output, { recursive: true });
  if (!(await lstat(output)).isDirectory()) throw new Error(`Expected an output directory at ${output}`);

  await inTemporaryDirectory(output, ".nomi-build-", async staging => {
    const packageRoot = join(staging, "package");
    const { build: buildPage } = await import("vite");
    await buildPage({ root: project, build: { outDir: join(packageRoot, "ui"), emptyOutDir: true } });
    await writeFile(join(packageRoot, manifestName), source, { flag: "wx" });
    const checkedDirectory = await validator.inspectAppDirectory(packageRoot);

    let archiveName;
    if (pack) {
      archiveName = `${manifest.id}-${manifest.version}.zip`;
      const archive = join(staging, archiveName);
      await writeZip(packageRoot, archive);
      const checkedZip = await inspectZip(archive);
      if (checkedZip.contentDigest !== checkedDirectory.contentDigest) {
        throw new Error("The ZIP contents differ from the validated package directory");
      }
    }

    await rm(packageDirectory, { recursive: true, force: true });
    await rename(packageRoot, packageDirectory);
    console.log(`Verified ${packageDirectory}`);
    if (archiveName) {
      const archive = join(output, archiveName);
      await rename(join(staging, archiveName), archive);
      console.log(`Verified ${archive}`);
    }
  });
}

try {
  const { positionals: [action, target, ...extra], values: { enterprise = false } } = parseArgs({
    allowPositionals: true,
    options: { enterprise: { type: "boolean" } },
  });
  if (extra.length || (target && action !== "check")) throw new Error("Only check accepts a directory or ZIP path");
  if (action === "check") await check(target ? resolve(project, target) : packageDirectory, enterprise);
  else if (action === "build" || action === "pack") await build(enterprise, action === "pack");
  else throw new Error("Use build, check:app, or pack:app from package.json");
} catch (error) {
  console.error(`Nomi app packaging failed: ${error.message}`);
  process.exitCode = 1;
}
