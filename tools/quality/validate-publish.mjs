#!/usr/bin/env node

import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, relative, resolve } from "node:path";

const root = process.cwd();
const args = new Set(process.argv.slice(2));
const stagedOnly = args.has("--staged");
const autoFixDocs = !args.has("--no-doc-autofix");
const autoFixAi = args.has("--ai-fix");
const allowMissingTestTarget = args.has("--allow-missing-test-target");
const reportPath = resolve(root, "tmp/quality/validate-publish-report.md");

const now = new Date();

function main() {
  const report = {
    startedAt: now.toISOString(),
    changedFiles: [],
    sourceFiles: [],
    testFiles: [],
    impactedProjects: [],
    jsdocIssues: [],
    docIssues: [],
    docFixes: [],
    testResults: [],
    aiActions: [],
    reviewActions: [],
    blockingIssues: [],
    warnings: [],
  };

  const changedFiles = getChangedFiles(stagedOnly);
  report.changedFiles = changedFiles;

  if (changedFiles.length === 0) {
    report.warnings.push("No changed files detected.");
    const reportMarkdown = writeReport(report);
    printSummary(report);
    printFullReport(reportMarkdown);
    return;
  }

  const projects = readWorkspaceProjects();

  const sourceFiles = changedFiles.filter(isSourceCodeFile);
  const testFiles = changedFiles.filter(isTestFile);
  report.sourceFiles = sourceFiles;
  report.testFiles = testFiles;

  const impactedProjects = getImpactedProjects(sourceFiles, projects);
  report.impactedProjects = impactedProjects.map((project) => project.name);

  if (sourceFiles.length > 0) {
    const jsdocIssues = runEslintJsdocCheck(sourceFiles);
    report.jsdocIssues = jsdocIssues;

    if (jsdocIssues.length > 0 && autoFixAi) {
      const aiAction = tryRunAiAutoFix(jsdocIssues, sourceFiles);
      report.aiActions.push(aiAction);

      if (aiAction.status === "executed") {
        const rerunIssues = runEslintJsdocCheck(sourceFiles);
        report.jsdocIssues = rerunIssues;
      }
    }

    const docValidation = validateProjectDocumentation({
      sourceFiles,
      changedFiles,
      impactedProjects,
      autoFixDocs,
    });

    report.docIssues = docValidation.issues;
    report.docFixes = docValidation.fixes;

    const testValidation = runProjectTests({
      impactedProjects,
      sourceFiles,
      testFiles,
      allowMissingTestTarget,
    });

    report.testResults = testValidation.results;
    report.warnings.push(...testValidation.warnings);
  }

  const reviewAction = tryRunCodeReview(changedFiles);
  if (reviewAction) {
    report.reviewActions.push(reviewAction);
  }

  report.blockingIssues.push(
    ...report.jsdocIssues.map(
      (issue) => `JSDoc: ${issue.file}:${issue.line} ${issue.message}`,
    ),
    ...report.docIssues.map((issue) => `Docs: ${issue}`),
    ...report.testResults
      .filter((result) => result.status === "failed" || result.status === "missing")
      .map((result) => `Tests: ${result.project} (${result.status})`),
  );

  const reportMarkdown = writeReport(report);
  printSummary(report);
  printFullReport(reportMarkdown);

  if (report.blockingIssues.length > 0) {
    process.exit(1);
  }
}

function runCommand(command, commandArgs, options = {}) {
  const execution = spawnSync(command, commandArgs, {
    cwd: root,
    encoding: "utf8",
    ...options,
  });

  return {
    status: execution.status ?? 1,
    stdout: execution.stdout ?? "",
    stderr: execution.stderr ?? "",
    error: execution.error,
  };
}

function runShellCommand(commandLine) {
  const execution = spawnSync(commandLine, {
    cwd: root,
    encoding: "utf8",
    shell: true,
  });

  return {
    status: execution.status ?? 1,
    stdout: execution.stdout ?? "",
    stderr: execution.stderr ?? "",
    error: execution.error,
  };
}

function commandExists(binary) {
  const result = runCommand("sh", ["-lc", `command -v ${binary}`]);
  return result.status === 0;
}

function getChangedFiles(useStagedOnly) {
  const files = new Set();

  const stagedOrAll = useStagedOnly
    ? ["diff", "--name-only", "--cached", "--diff-filter=ACMR"]
    : ["diff", "--name-only", "--diff-filter=ACMR", "HEAD"];

  const trackedOutput = safeGitOutput(stagedOrAll);
  for (const file of splitLines(trackedOutput)) {
    files.add(normalizePath(file));
  }

  if (!useStagedOnly) {
    const untrackedOutput = safeGitOutput([
      "ls-files",
      "--others",
      "--exclude-standard",
    ]);

    for (const file of splitLines(untrackedOutput)) {
      files.add(normalizePath(file));
    }
  }

  return [...files].sort();
}

function safeGitOutput(args) {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return "";
  }
}

function splitLines(value) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function normalizePath(path) {
  return path.replace(/\\/g, "/");
}

function isSourceCodeFile(file) {
  if (!file.startsWith("apps/") && !file.startsWith("libs/")) {
    return false;
  }

  if (isTestFile(file)) {
    return false;
  }

  return /\.(ts|tsx|js|jsx|mts|cts)$/.test(file);
}

function isTestFile(file) {
  return /(\.spec\.|\.test\.|\.e2e\.)/.test(file);
}

function readWorkspaceProjects() {
  const projectConfigPaths = splitLines(
    runCommand("sh", ["-lc", "find apps libs -maxdepth 3 -name project.json -print | sort"]).stdout,
  );

  const projects = [];

  for (const configPath of projectConfigPaths) {
    const absoluteConfigPath = resolve(root, configPath);

    if (!existsSync(absoluteConfigPath)) {
      continue;
    }

    const raw = readFileSync(absoluteConfigPath, "utf8");
    const parsed = JSON.parse(raw);
    const projectRoot = normalizePath(dirname(configPath));

    projects.push({
      name: parsed.name,
      root: projectRoot,
      type: parsed.projectType,
      targets: Object.keys(parsed.targets ?? {}),
    });
  }

  return projects;
}

function getImpactedProjects(sourceFiles, projects) {
  const impacted = new Map();

  for (const file of sourceFiles) {
    for (const project of projects) {
      const prefix = `${project.root}/`;
      if (file === project.root || file.startsWith(prefix)) {
        impacted.set(project.name, project);
      }
    }
  }

  return [...impacted.values()].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
}

function runEslintJsdocCheck(sourceFiles) {
  if (sourceFiles.length === 0) {
    return [];
  }

  const commandArgs = ["exec", "eslint", "-f", "json", ...sourceFiles];
  const result = runCommand("pnpm", commandArgs);

  if (result.status !== 0 && !result.stdout.trim()) {
    return [
      {
        file: "<eslint>",
        line: 0,
        message: result.stderr.trim() || "ESLint execution failed.",
      },
    ];
  }

  const rawOutput = result.stdout.trim();
  if (!rawOutput) {
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(rawOutput);
  } catch {
    return [
      {
        file: "<eslint>",
        line: 0,
        message: "Unable to parse ESLint JSON output.",
      },
    ];
  }

  const issues = [];

  for (const fileResult of parsed) {
    for (const message of fileResult.messages ?? []) {
      if (message.ruleId !== "local-rules/require-complete-jsdoc") {
        continue;
      }

      issues.push({
        file: normalizePath(relative(root, fileResult.filePath)),
        line: message.line ?? 0,
        message: message.message,
      });
    }
  }

  return issues;
}

function validateProjectDocumentation({
  sourceFiles,
  changedFiles,
  impactedProjects,
  autoFixDocs: shouldAutoFixDocs,
}) {
  const issues = [];
  const fixes = [];

  for (const project of impactedProjects) {
    const projectSourceFiles = sourceFiles.filter((file) =>
      file.startsWith(`${project.root}/`),
    );

    if (projectSourceFiles.length === 0) {
      continue;
    }

    const docsBasePath = getProjectDocsPath(project);
    const docsAbsolutePath = resolve(root, docsBasePath);

    if (!existsSync(docsAbsolutePath)) {
      issues.push(
        `${project.name}: documentation folder missing (${docsBasePath}).`,
      );

      if (shouldAutoFixDocs) {
        scaffoldProjectDocs(project, docsBasePath);
        fixes.push(`${project.name}: generated documentation scaffold.`);
      }
    }

    const docsChanged = changedFiles.some(
      (file) => file === docsBasePath || file.startsWith(`${docsBasePath}/`),
    );

    if (!docsChanged) {
      issues.push(`${project.name}: no project documentation update detected.`);
    }

    const changelogRelativePath = normalizePath(`${docsBasePath}/changelog.md`);
    const versioningRelativePath = normalizePath(`${docsBasePath}/versioning.md`);
    const versionRelativePath = normalizePath(`${docsBasePath}/version.json`);
    const changelogAbsolutePath = resolve(root, changelogRelativePath);
    const versioningAbsolutePath = resolve(root, versioningRelativePath);
    const versionAbsolutePath = resolve(root, versionRelativePath);

    if (!existsSync(changelogAbsolutePath)) {
      issues.push(`${project.name}: changelog missing (${changelogRelativePath}).`);
    }

    if (!existsSync(versioningAbsolutePath)) {
      issues.push(`${project.name}: versioning doc missing (${versioningRelativePath}).`);
    }

    if (!existsSync(versionAbsolutePath)) {
      issues.push(`${project.name}: version file missing (${versionRelativePath}).`);
    }

    const changelogChanged = changedFiles.includes(changelogRelativePath);
    const versionChanged = changedFiles.includes(versionRelativePath);

    if (!changelogChanged || !versionChanged) {
      issues.push(
        `${project.name}: missing versioning updates (expected changes in ${versionRelativePath} and ${changelogRelativePath}).`,
      );
    }

    if (
      shouldAutoFixDocs &&
      (!existsSync(changelogAbsolutePath) ||
        !existsSync(versioningAbsolutePath) ||
        !existsSync(versionAbsolutePath) ||
        !changelogChanged ||
        !versionChanged)
    ) {
      const versionState = ensureProjectVersionFile(versionAbsolutePath, project.name);
      const nextVersion = bumpSemver(versionState.version, "patch");
      writeProjectVersionFile(versionAbsolutePath, project.name, nextVersion);
      ensureProjectVersioningDoc(versioningAbsolutePath, project.name);
      appendProjectChangelog(changelogAbsolutePath, {
        project,
        projectSourceFiles,
        version: nextVersion,
      });
      fixes.push(
        `${project.name}: bumped version to ${nextVersion} and updated ${normalizePath(
          relative(root, changelogAbsolutePath),
        )}.`,
      );
    }

    const requiredBusinessRulesPath = resolve(root, docsBasePath, "business-rules");
    if (!existsSync(requiredBusinessRulesPath)) {
      issues.push(
        `${project.name}: business-rules folder missing (${normalizePath(relative(root, requiredBusinessRulesPath))}).`,
      );

      if (shouldAutoFixDocs) {
        mkdirSync(requiredBusinessRulesPath, { recursive: true });
        const ruleTemplatePath = resolve(
          root,
          "docs/templates",
          project.type === "application" ? "app" : "lib",
          "business-rules/entity.template.md",
        );
        const ruleFilePath = resolve(
          requiredBusinessRulesPath,
          `${project.name}-autogenerated.md`,
        );
        const template = readFileSync(ruleTemplatePath, "utf8")
          .replaceAll("<entity-name>", `${project.name}-autogenerated`)
          .replaceAll("<path/to/code>", project.root)
          .replaceAll("<path/to/test>", `${project.root}/**/*.spec.ts`);
        writeFileSync(ruleFilePath, template);
        fixes.push(
          `${project.name}: created ${normalizePath(relative(root, ruleFilePath))}.`,
        );
      }
    }
  }

  if (shouldAutoFixDocs && issues.length > 0) {
    const reevaluated = validateProjectDocumentation({
      sourceFiles,
      changedFiles: getChangedFiles(false),
      impactedProjects,
      autoFixDocs: false,
    });

    return {
      issues: reevaluated.issues,
      fixes,
    };
  }

  return { issues, fixes };
}

function getProjectDocsPath(project) {
  if (project.root) {
    return normalizePath(`${project.root}/docs`);
  }

  if (project.type === "application") {
    return normalizePath(`apps/${project.name}/docs`);
  }

  if (project.type === "library") {
    return normalizePath(`libs/${project.name}/docs`);
  }

  return normalizePath(`${project.name}/docs`);
}

function scaffoldProjectDocs(project, docsBasePath) {
  const absolutePath = resolve(root, docsBasePath);
  mkdirSync(absolutePath, { recursive: true });
  mkdirSync(resolve(absolutePath, "business-rules"), { recursive: true });

  const templateRoot = resolve(
    root,
    "docs/templates",
    project.type === "application" ? "app" : "lib",
  );

  const templates =
    project.type === "application"
      ? [
          ["README.template.md", "README.md"],
          ["architecture.template.md", "architecture.md"],
          ["commands.template.md", "commands.md"],
          ["versioning.template.md", "versioning.md"],
          ["changelog.template.md", "changelog.md"],
          ["business-rules/entity.template.md", "business-rules/core.md"],
        ]
      : [
          ["README.template.md", "README.md"],
          ["architecture.template.md", "architecture.md"],
          ["public-api.template.md", "public-api.md"],
          ["usage.template.md", "usage.md"],
          ["versioning.template.md", "versioning.md"],
          ["changelog.template.md", "changelog.md"],
          ["business-rules/entity.template.md", "business-rules/core.md"],
        ];

  for (const [templateRelativePath, destinationRelativePath] of templates) {
    const templatePath = resolve(templateRoot, templateRelativePath);
    const destinationPath = resolve(absolutePath, destinationRelativePath);

    if (existsSync(destinationPath)) {
      continue;
    }

    const content = readFileSync(templatePath, "utf8");
    writeFileSync(destinationPath, personalizeTemplate(content, project));
  }

  const versionPath = resolve(absolutePath, "version.json");
  ensureProjectVersionFile(versionPath, project.name);
}

function personalizeTemplate(content, project) {
  const libName = project.root.startsWith("libs/")
    ? project.root.replace(/^libs\//, "")
    : project.name;

  return content
    .replaceAll("<app-name>", project.name)
    .replaceAll("<lib-name>", libName)
    .replaceAll("<domain>/<lib-name>", libName)
    .replaceAll("<team-or-person>", "TBD")
    .replaceAll("<project-name>", project.name)
    .replaceAll("<app-key>", inferAppKey(project.name))
    .replaceAll("<entity-name>", "core");
}

function inferAppKey(projectName) {
  if (projectName === "gourmy-ui") {
    return "grm-ui";
  }

  if (projectName === "gourmy-api") {
    return "grm-api";
  }

  return projectName;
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
      throw new Error("Invalid version payload");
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

function ensureProjectVersioningDoc(versioningPath, projectName) {
  if (existsSync(versioningPath)) {
    return;
  }

  const content = [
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

  writeFileSync(versioningPath, `${content}\n`);
}

function appendProjectChangelog(changelogPath, { project, projectSourceFiles, version }) {
  mkdirSync(dirname(changelogPath), { recursive: true });

  const day = formatDate(now);
  const header = `# Changelog - ${project.name}\n\n`;
  const section = [
    `## ${version} - ${day}`,
    "",
    "### Changed",
    "",
    ...projectSourceFiles.map((file) => `- Updated \`${file}\``),
    "",
  ].join("\n");

  if (!existsSync(changelogPath)) {
    writeFileSync(changelogPath, `${header}${section}`);
    return;
  }

  const existing = readFileSync(changelogPath, "utf8");
  const updated = `${existing.trimEnd()}\n\n${section}`;
  writeFileSync(changelogPath, `${updated}\n`);
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function runProjectTests({
  impactedProjects,
  sourceFiles,
  testFiles,
  allowMissingTestTarget: allowMissing,
}) {
  const results = [];
  const warnings = [];

  for (const project of impactedProjects) {
    const projectSourceFiles = sourceFiles.filter((file) =>
      file.startsWith(`${project.root}/`),
    );

    if (projectSourceFiles.length === 0) {
      continue;
    }

    const projectTestFiles = testFiles.filter((file) =>
      file.startsWith(`${project.root}/`),
    );

    if (projectTestFiles.length === 0) {
      warnings.push(
        `${project.name}: no changed test files detected for modified source code.`,
      );
    }

    const target = resolveTestTarget(project);

    if (!target) {
      results.push({
        project: project.name,
        target: "<none>",
        status: allowMissing ? "skipped" : "missing",
        output: "No test-like target found (`test` or `e2e`).",
      });
      continue;
    }

    const execution = runCommand("pnpm", ["nx", "run", `${project.name}:${target}`], {
      env: {
        ...process.env,
        NX_DAEMON: "false",
      },
    });

    results.push({
      project: project.name,
      target,
      status: execution.status === 0 ? "passed" : "failed",
      output: truncateOutput(`${execution.stdout}\n${execution.stderr}`, 4000),
    });
  }

  return { results, warnings };
}

function resolveTestTarget(project) {
  const targetSet = new Set(project.targets);
  const inferredTargets = getInferredTargets(project.name);
  for (const target of inferredTargets) {
    targetSet.add(target);
  }

  if (targetSet.has("test")) {
    return "test";
  }

  if (targetSet.has("e2e")) {
    return "e2e";
  }

  return null;
}

const inferredTargetsCache = new Map();

function getInferredTargets(projectName) {
  if (inferredTargetsCache.has(projectName)) {
    return inferredTargetsCache.get(projectName);
  }

  const execution = runCommand("pnpm", ["nx", "show", "project", projectName, "--json"]);
  if (execution.status !== 0) {
    inferredTargetsCache.set(projectName, []);
    return [];
  }

  try {
    const parsed = JSON.parse(execution.stdout);
    const targets = Object.keys(parsed.targets ?? {});
    inferredTargetsCache.set(projectName, targets);
    return targets;
  } catch {
    inferredTargetsCache.set(projectName, []);
    return [];
  }
}

function tryRunAiAutoFix(jsdocIssues, sourceFiles) {
  const commandLine =
    process.env.CODEX_AUTOFIX_CMD ||
    (commandExists("codex")
      ? "codex exec --full-auto --sandbox workspace-write"
      : "");

  if (!commandLine) {
    return {
      provider: "codex",
      status: "skipped",
      details:
        "CODEX_AUTOFIX_CMD is not configured and `codex` is unavailable. Skipping AI autofix for JSDoc/tests.",
    };
  }

  const prompt = buildAiPrompt(jsdocIssues, sourceFiles);
  const execution = runShellCommand(`${commandLine} ${shellQuote(prompt)}`);

  return {
    provider: "codex",
    status: execution.status === 0 ? "executed" : "failed",
    details: truncateOutput(`${execution.stdout}\n${execution.stderr}`, 4000),
  };
}

function buildAiPrompt(jsdocIssues, sourceFiles) {
  const issueLines = jsdocIssues
    .slice(0, 120)
    .map((issue) => `- ${issue.file}:${issue.line} ${issue.message}`)
    .join("\n");

  return [
    "Fix only verifiable gaps for changed files.",
    "Requirements:",
    "1) Resolve missing JSDoc based on local ESLint rules.",
    "2) Add/update tests for modified behavior.",
    "3) Do not invent behavior, API, exports, constraints, or business rules.",
    "4) Any docs change must be directly verified from repository files; if not verifiable, do not add the claim.",
    "5) When implementation is empty or missing, state that explicitly instead of speculating.",
    "6) For any business-rules section named `Produced Outputs`, include a TypeScript schema (in `Format` column or in a code block right under the table).",
    "Changed source files:",
    ...sourceFiles.map((file) => `- ${file}`),
    "JSDoc issues:",
    issueLines || "- none",
  ].join("\n");
}

function shellQuote(value) {
  return `'${value.replace(/'/g, `'"'"'`)}'`;
}

function tryRunCodeReview(changedFiles) {
  const preferredCodeRabbitCommand =
    process.env.CODERABBIT_REVIEW_CMD ||
    (commandExists("coderabbit") ? "coderabbit review" : "");

  if (preferredCodeRabbitCommand) {
    const prompt = [
      "Review changed files and report bugs, regressions, missing tests, and guideline violations.",
      "Changed files:",
      ...changedFiles.map((file) => `- ${file}`),
    ].join("\n");

    const execution = runShellCommand(
      `${preferredCodeRabbitCommand} ${shellQuote(prompt)}`,
    );

    return {
      provider: "coderabbit",
      status: execution.status === 0 ? "executed" : "failed",
      details: truncateOutput(`${execution.stdout}\n${execution.stderr}`, 4000),
    };
  }

  if (!commandExists("codex")) {
    return {
      provider: "coderabbit",
      status: "skipped",
      details:
        "CODERABBIT_REVIEW_CMD is not configured and `coderabbit` is unavailable. No fallback review tool available.",
    };
  }

  const fallbackPrompt = [
    "Perform a strict code review.",
    "Focus: bugs, regressions, missing tests, and guideline violations.",
    "Changed files:",
    ...changedFiles.map((file) => `- ${file}`),
  ].join("\n");
  const execution = runShellCommand(
    `codex review --uncommitted ${shellQuote(fallbackPrompt)}`,
  );

  return {
    provider: "codex-review-fallback",
    status: execution.status === 0 ? "executed" : "failed",
    details: truncateOutput(`${execution.stdout}\n${execution.stderr}`, 4000),
  };
}

function truncateOutput(value, maxChars) {
  if (value.length <= maxChars) {
    return value;
  }

  return `${value.slice(0, maxChars)}\n... [truncated]`;
}

function writeReport(report) {
  mkdirSync(dirname(reportPath), { recursive: true });

  const lines = [
    "# Validate Publish Report",
    "",
    `- Started at: ${report.startedAt}`,
    `- Blocking issues: ${report.blockingIssues.length}`,
    `- Changed files: ${report.changedFiles.length}`,
    "",
    "## Changed Files",
    "",
    ...listOrPlaceholder(report.changedFiles, "No changed files."),
    "",
    "## Impacted Projects",
    "",
    ...listOrPlaceholder(report.impactedProjects, "No impacted projects."),
    "",
    "## JSDoc Issues",
    "",
    ...listOrPlaceholder(
      report.jsdocIssues.map(
        (issue) => `${issue.file}:${issue.line} - ${issue.message}`,
      ),
      "No JSDoc issues.",
    ),
    "",
    "## Project Docs Issues",
    "",
    ...listOrPlaceholder(report.docIssues, "No project docs issues."),
    "",
    "## Project Docs Auto-Fixes",
    "",
    ...listOrPlaceholder(report.docFixes, "No docs auto-fix executed."),
    "",
    "## Test Results",
    "",
    ...listOrPlaceholder(
      report.testResults.map(
        (result) => `${result.project}:${result.target} -> ${result.status}`,
      ),
      "No test run executed.",
    ),
    "",
    "## AI Actions",
    "",
    ...listOrPlaceholder(
      report.aiActions.map(
        (action) => `${action.provider} -> ${action.status}: ${action.details}`,
      ),
      "No AI action.",
    ),
    "",
    "## Review Actions",
    "",
    ...listOrPlaceholder(
      report.reviewActions.map(
        (action) => `${action.provider} -> ${action.status}: ${action.details}`,
      ),
      "No review action.",
    ),
    "",
    "## Warnings",
    "",
    ...listOrPlaceholder(report.warnings, "No warnings."),
    "",
    "## Blocking Issues",
    "",
    ...listOrPlaceholder(report.blockingIssues, "No blocking issues."),
    "",
  ];

  const markdown = `${lines.join("\n")}\n`;
  writeFileSync(reportPath, markdown);
  return markdown;
}

function listOrPlaceholder(values, placeholder) {
  if (!values || values.length === 0) {
    return [`- ${placeholder}`];
  }

  return values.map((value) => `- ${value}`);
}

function printSummary(report) {
  console.log("\nvalidate-publish summary");
  console.log(`- changed files: ${report.changedFiles.length}`);
  console.log(`- impacted projects: ${report.impactedProjects.length}`);
  console.log(`- jsdoc issues: ${report.jsdocIssues.length}`);
  console.log(`- docs issues: ${report.docIssues.length}`);
  console.log(
    `- test failures/missing: ${report.testResults.filter((result) => result.status === "failed" || result.status === "missing").length}`,
  );
  console.log(`- report: ${normalizePath(relative(root, reportPath))}`);

  if (report.blockingIssues.length > 0) {
    console.log("- result: FAILED");
    return;
  }

  console.log("- result: PASSED");
}

function printFullReport(markdown) {
  console.log("\nvalidate-publish full report");
  console.log(markdown);
}

main();
