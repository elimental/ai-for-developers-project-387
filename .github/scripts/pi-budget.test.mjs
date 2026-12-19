// Запуск: node --test .github/scripts/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { countSpent, runName } from "./pi-budget.mjs";

const job = (run_id, run_attempt, conclusion, name = "pi") => ({
  name,
  run_id,
  run_attempt,
  steps: [
    { name: "Разобрать команду", conclusion: "success" },
    { name: "Запустить pi", conclusion },
  ],
});
const current = { runId: 100, runAttempt: 1 };

test("не считает прогоны без вызова модели", () => {
  assert.equal(countSpent([job(1, 1, "skipped"), job(2, 1, null)], current), 0);
});

test("считает успех, сбой и отмену", () => {
  assert.equal(countSpent([job(1, 1, "success"), job(2, 1, "failure"), job(3, 1, "cancelled")], current), 3);
});

test("Re-run того же прогона — новая попытка", () => {
  assert.equal(countSpent([job(1, 1, "failure"), job(1, 2, "success")], current), 2);
});

test("текущая попытка не считается, а прошлая попытка того же прогона — да", () => {
  assert.equal(countSpent([job(100, 1, "failure"), job(100, 2, "success")], { runId: 100, runAttempt: 2 }), 1);
});

test("посторонние задания не считаются", () => {
  assert.equal(countSpent([job(1, 1, "success", "report")], current), 0);
});

test("имя прогона содержит номер PR", () => {
  assert.equal(runName(12), "pi-agent #12");
});

test("run-name воркфлоу pi-agent совпадает с именем, по которому счётчик ищет прогоны", () => {
  const yml = readFileSync(new URL("../workflows/pi-agent.yml", import.meta.url), "utf8");
  const raw = yml.match(/^run-name:\s*(.*)$/m)?.[1];
  assert.ok(raw, "в pi-agent.yml нет run-name");
  // Без кавычек «#» с пробелом перед ним — комментарий YAML, и имя теряет номер PR.
  assert.match(raw, /^(".*"|'.*')\s*$/, "run-name должен быть в кавычках");
  const rendered = raw.slice(1, -1).replace(/\$\{\{[^}]*\}\}/g, "123");
  assert.equal(rendered, runName(123));
});
