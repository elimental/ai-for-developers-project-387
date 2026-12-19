#!/usr/bin/env node
/**
 * Предел запусков агента на один PR. Вызывается воркфлоу pi-agent.yml ДО вызова модели.
 *
 * Источник истины — история прогонов Actions (читается токеном GITHUB_TOKEN с actions: read).
 * Токен агента (AGENT_GITHUB_TOKEN) прав на Actions не имеет и историю удалить не может.
 * Комментарий в PR — только отчёт, на счёт не влияет.
 *
 * Попыткой считается каждое задание `pi`, в котором шаг «Запустить pi» был начат
 * (success, failure или cancelled): тайм-аут, отмена и Re-run расходуют попытку.
 * Прогоны, отклонённые фильтром, непонятной командой или самим пределом, не считаются.
 * Прогон ищется по имени `pi-agent #<номер>` (run-name воркфлоу).
 *
 * Вывод в $GITHUB_OUTPUT: used, limit, exhausted (true/false).
 */
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const JOB_NAME = "pi";
export const MODEL_STEP = "Запустить pi";
const SPENT = new Set(["success", "failure", "cancelled"]);

/** Считает потраченные попытки по заданиям прошлых прогонов (все попытки Re-run). */
export function countSpent(jobs, current) {
  return jobs.filter(
    (j) =>
      j.name === JOB_NAME &&
      !(j.run_id === current.runId && j.run_attempt === current.runAttempt) &&
      (j.steps ?? []).some((s) => s.name === MODEL_STEP && SPENT.has(s.conclusion)),
  ).length;
}

export function runName(number) {
  return `pi-agent #${number}`;
}

function gh(args) {
  const out = execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function loadJobs({ repo, number }) {
  const runs = gh([
    "api",
    "--paginate",
    `repos/${repo}/actions/workflows/pi-agent.yml/runs?per_page=100`,
    "--jq",
    `.workflow_runs[] | select(.display_title == "${runName(number)}") | {id}`,
  ]);
  const jobs = [];
  for (const { id } of runs) {
    jobs.push(
      ...gh([
        "api",
        "--paginate",
        `repos/${repo}/actions/runs/${id}/jobs?filter=all&per_page=100`,
        "--jq",
        ".jobs[] | {name, run_id, run_attempt, steps: [.steps[] | {name, conclusion}]}",
      ]),
    );
  }
  return jobs;
}

function main() {
  const { REPO, NUMBER, PI_RUN_LIMIT, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_OUTPUT } = process.env;
  const limit = Number.parseInt(PI_RUN_LIMIT ?? "", 10);
  if (!REPO || !NUMBER || !Number.isInteger(limit) || limit < 0) {
    throw new Error(`неверные параметры: REPO=${REPO} NUMBER=${NUMBER} PI_RUN_LIMIT=${PI_RUN_LIMIT}`);
  }
  const used = countSpent(loadJobs({ repo: REPO, number: NUMBER }), {
    runId: Number(GITHUB_RUN_ID),
    runAttempt: Number(GITHUB_RUN_ATTEMPT),
  });
  const exhausted = used >= limit;
  console.log(`PR #${NUMBER}: израсходовано ${used} из ${limit}, ${exhausted ? "предел исчерпан" : "модель можно вызывать"}`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `used=${used}\nlimit=${limit}\nexhausted=${exhausted}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
