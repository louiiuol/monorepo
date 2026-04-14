#!/usr/bin/env node

import { spawnSync } from "node:child_process";

const root = process.cwd();

main();

function main() {
  const codexPath = commandPath("codex");
  const coderabbitPath = commandPath("coderabbit");

  console.log("\nAI integrations setup");
  console.log(`- codex: ${codexPath || "not found"}`);
  console.log(`- coderabbit: ${coderabbitPath || "not found"}`);

  if (codexPath) {
    const version = run("codex", ["--version"]);
    const status = run("codex", ["login", "status"]);
    console.log(
      `- codex version: ${firstLine(combinedOutput(version)) || "unknown"}`,
    );
    console.log(`- codex auth: ${extractCodexLoginLine(status) || "unknown"}`);
  } else {
    console.log("\nCodex not installed.");
    console.log("Install/upgrade with one of:");
    console.log("- npm i -g @openai/codex");
    console.log("- brew install codex");
  }

  if (!coderabbitPath) {
    console.log("\nCodeRabbit CLI not installed.");
    console.log("Install with:");
    console.log("- curl -fsSL https://cli.coderabbit.ai/install.sh | sh");
    console.log("Then authenticate:");
    console.log("- coderabbit auth login");
  }

  console.log("\nEnvironment examples for ws:validate:publish:");
  console.log(
    `export CODEX_AUTOFIX_CMD='codex exec --full-auto --sandbox workspace-write'`,
  );
  console.log(`export CODERABBIT_REVIEW_CMD='coderabbit review'`);

  console.log("\nQuick run:");
  console.log("- pnpm ws:validate:publish --staged --ai-fix");
}

function commandPath(binary) {
  const result = run("sh", ["-lc", `command -v ${binary}`]);
  if (result.status !== 0) {
    return "";
  }

  return firstLine(result.stdout);
}

function run(command, args) {
  const execution = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
  });

  return {
    status: execution.status ?? 1,
    stdout: execution.stdout ?? "",
    stderr: execution.stderr ?? "",
  };
}

function firstLine(value) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
}

function combinedOutput(result) {
  return `${result.stdout}\n${result.stderr}`.trim();
}

function extractCodexLoginLine(result) {
  const lines = combinedOutput(result)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const informativeLine = lines.find(
    (line) => /logged in|not logged|authenticated/i.test(line),
  );

  if (informativeLine) {
    return informativeLine;
  }

  return lines.find((line) => !line.startsWith("WARNING:")) || "";
}
