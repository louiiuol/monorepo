#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const root = process.cwd();
const now = new Date();
const options = parseArgs(process.argv.slice(2));

main();

function main() {
  if (!options.project) {
    fail(
      "Missing --project. Example: pnpm ws:version:bump -- --project shared-trpc --type patch --message \"Describe the change\"",
    );
  }

  if (!["major", "minor", "patch"].includes(options.type)) {
    fail("Invalid --type. Allowed values: major, minor, patch.");
  }

  const projects = readWorkspaceProjects();
  const project = resolveProject(projects, options.project);

  if (!project) {
    fail(
      `Project not found: ${options.project}. Known projects: ${projects
        .map((candidate) => candidate.name)
        .sort()
        .join(", ")}`,
    );
  }

  const docsBasePath = resolve(root, project.root, "docs");
  const versionPath = resolve(docsBasePath, "version.json");
  const changelogPath = resolve(docsBasePath, "changelog.md");
  const versioningPath = resolve(docsBasePath, "versioning.md");
  const day = formatDate(now);
  const summary = options.message || "Version bump requested by workspace command.";

  mkdirSync(docsBasePath, { recursive: true });

  const current = ensureProjectVersionFile(versionPath, project.name);
  const nextVersion = bumpSemver(current.version, options.type);
  writeProjectVersionFile(versionPath, project.name, nextVersion);

  if (!existsSync(versioningPath)) {
    writeFileSync(versioningPath, buildDefaultVersioningMarkdown(project.name));
  }

  appendChangelogEntry(changelogPath, {
    projectName: project.name,
    version: nextVersion,
    day,
    summary,
  });

  console.log(`Project: ${project.name}`);
  console.log(`Version: ${current.version} -> ${nextVersion}`);
  console.log(`Updated: ${toWorkspacePath(versionPath)}`);
  console.log(`Updated: ${toWorkspacePath(changelogPath)}`);
  console.log(`Ensured: ${toWorkspacePath(versioningPath)}`);
}

function parseArgs(argv) {
  const parsed = {
    project: "",
    type: "patch",
    message: "",
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--project" || arg === "-p") {
      parsed.project = argv[index + 1] ?? "";
      index += 1;
      continue;
    }

    if (arg === "--type" || arg === "-t") {
      parsed.type = argv[index + 1] ?? "";
      index += 1;
      continue;
    }

    if (arg === "--message" || arg === "-m") {
      parsed.message = argv[index + 1] ?? "";
      index += 1;
    }
  }

  return parsed;
}

function readWorkspaceProjects() {
  const configs = runCommand("find apps libs -maxdepth 3 -name project.json -print | sort");
  const projects = [];

  for (const configPath of splitLines(configs)) {
    const absolutePath = resolve(root, configPath);
    const raw = readFileSync(absolutePath, "utf8");
    const parsed = JSON.parse(raw);
    const rootPath = configPath.replace(/\/project\.json$/, "");

    projects.push({
      name: parsed.name,
      root: rootPath.replace(/\\/g, "/"),
    });
  }

  return projects;
}

function resolveProject(projects, selector) {
  const normalized = selector.replace(/\\/g, "/").replace(/\/$/, "");

  return projects.find(
    (project) => project.name === normalized || project.root === normalized,
  );
}

function ensureProjectVersionFile(versionPath, projectName) {
  mkdirSync(dirname(versionPath), { recursive: true });

  if (!existsSync(versionPath)) {
    const initial = {
      name: projectName,
      version: "0.1.0",
      updatedAt: now.toISOString(),
    };
    writeFileSync(versionPath, `${JSON.stringify(initial, null, 2)}\n`);
    return initial;
  }

  try {
    const parsed = JSON.parse(readFileSync(versionPath, "utf8"));
    if (typeof parsed.version !== "string") {
      throw new Error("Invalid version field.");
    }

    return {
      name: parsed.name || projectName,
      version: parsed.version,
      updatedAt: parsed.updatedAt || now.toISOString(),
    };
  } catch {
    const fallback = {
      name: projectName,
      version: "0.1.0",
      updatedAt: now.toISOString(),
    };
    writeFileSync(versionPath, `${JSON.stringify(fallback, null, 2)}\n`);
    return fallback;
  }
}

function writeProjectVersionFile(versionPath, projectName, version) {
  const payload = {
    name: projectName,
    version,
    updatedAt: now.toISOString(),
  };

  writeFileSync(versionPath, `${JSON.stringify(payload, null, 2)}\n`);
}

function appendChangelogEntry(changelogPath, { projectName, version, day, summary }) {
  mkdirSync(dirname(changelogPath), { recursive: true });

  const header = `# Changelog - ${projectName}\n\n`;
  const section = [
    `## ${version} - ${day}`,
    "",
    "### Changed",
    "",
    `- ${summary}`,
    "",
  ].join("\n");

  if (!existsSync(changelogPath)) {
    writeFileSync(changelogPath, `${header}${section}`);
    return;
  }

  const existing = readFileSync(changelogPath, "utf8");
  writeFileSync(changelogPath, `${existing.trimEnd()}\n\n${section}\n`);
}

function buildDefaultVersioningMarkdown(projectName) {
  return [
    `# Versioning - ${projectName}`,
    "",
    "## Version Source Of Truth",
    "",
    '- Current version is stored in [`./version.json`](./version.json).',
    '- Use `pnpm ws:version:bump -- --project <project-name> --type patch --message "<summary>"` to update version and changelog together.',
    "",
    "## Compatibility Policy",
    "",
    "- We use semantic versioning:",
    "  - `major`: breaking contract changes.",
    "  - `minor`: backward-compatible feature additions.",
    "  - `patch`: backward-compatible fixes/internal changes.",
    "",
  ].join("\n");
}

function bumpSemver(version, type) {
  const parsed = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!parsed) {
    return "0.1.0";
  }

  const major = Number(parsed[1]);
  const minor = Number(parsed[2]);
  const patch = Number(parsed[3]);

  if (type === "major") {
    return `${major + 1}.0.0`;
  }

  if (type === "minor") {
    return `${major}.${minor + 1}.0`;
  }

  return `${major}.${minor}.${patch + 1}`;
}

function runCommand(commandLine) {
  return execFileSync("sh", ["-lc", commandLine], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function splitLines(value) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function toWorkspacePath(absolutePath) {
  return absolutePath.replace(`${root}/`, "").replace(/\\/g, "/");
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
