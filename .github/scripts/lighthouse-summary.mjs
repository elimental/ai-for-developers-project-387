// Сводка отчёта Lighthouse для агента (lighthouse-audit.yml).
//
// Агент не читает полный отчёт (сотни КБ): скрипт без модели выбирает находки и пишет
// summary.json (для агента) и summary.md (для журнала прогона).
//
// Находка — аудит Lighthouse с оценкой ниже 1, входящий в одну из категорий.
// Отпечаток находки (fingerprint) — `lighthouse:<id аудита>`: по нему агент ищет уже созданные issue.
// В сводку попадают не более MAX_FINDINGS находок (по возрастанию оценки, затем по id), остальные
// перечислены в omitted. Так один и тот же отчёт даёт один и тот же набор находок, а повторный запуск
// не заводит «следующую порцию» задач.
//
// Недоступность приложения — это «нет данных» (status: "no-data"), а не «находок нет».

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const DEFAULT_MAX_FINDINGS = 3;

const IGNORED_MODES = new Set(["informative", "manual", "notApplicable", "error"]);
const DESCRIPTION_LIMIT = 400;

// Markdown-ссылки из описаний Lighthouse ([Learn more](url)) оставляем как есть, но текст ужимаем.
function shorten(text, limit = DESCRIPTION_LIMIT) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean;
}

export function collectFindings(report, maxFindings = DEFAULT_MAX_FINDINGS) {
  const categoryOf = new Map();
  for (const [categoryId, category] of Object.entries(report.categories ?? {})) {
    for (const ref of category.auditRefs ?? []) {
      if (!categoryOf.has(ref.id)) categoryOf.set(ref.id, categoryId);
    }
  }

  const all = [];
  for (const [id, audit] of Object.entries(report.audits ?? {})) {
    if (!categoryOf.has(id)) continue;
    if (audit.score == null || audit.score >= 1) continue;
    if (IGNORED_MODES.has(audit.scoreDisplayMode)) continue;
    all.push({
      fingerprint: `lighthouse:${id}`,
      auditId: id,
      category: categoryOf.get(id),
      title: audit.title,
      score: audit.score,
      displayValue: audit.displayValue ?? null,
      description: shorten(audit.description),
      training: false,
    });
  }
  all.sort((a, b) => a.score - b.score || a.auditId.localeCompare(b.auditId));
  return { findings: all.slice(0, maxFindings), omitted: all.slice(maxFindings).map((f) => f.fingerprint) };
}

// Учебная находка: явно помеченная, не относится к реальному приложению.
export function trainingFinding() {
  return {
    fingerprint: "lighthouse:training-demo",
    auditId: "training-demo",
    category: "training",
    title: "УЧЕБНАЯ находка: подготовленная проверка создания issue",
    score: 0,
    displayValue: null,
    description:
      "Учебный пример для демонстрации воркфлоу. Это не дефект приложения: находка добавлена вручную при запуске с training=true.",
    training: true,
  };
}

export function buildSummary({ report: rawReport, appUrl, reason, training = false, maxFindings = DEFAULT_MAX_FINDINGS, runUrl = null }) {
  // runtimeError (например, NO_FCP): страница не отрисовалась, оценки в отчёте недостоверны.
  const runtimeError = rawReport?.runtimeError;
  const report = runtimeError ? null : rawReport;
  if (runtimeError) reason = `Lighthouse не смог проверить страницу: ${runtimeError.code} ${runtimeError.message ?? ""}`.trim();
  const summary = {
    appUrl,
    runUrl,
    status: report ? "ok" : "no-data",
    reason: report ? null : reason || "отчёт Lighthouse не получен",
    lighthouseVersion: report?.lighthouseVersion ?? null,
    fetchTime: report?.fetchTime ?? null,
    scores: Object.fromEntries(
      Object.entries(report?.categories ?? {}).map(([id, category]) => [id, category.score]),
    ),
    findings: [],
    omitted: [],
    training,
  };
  if (report) {
    const { findings, omitted } = collectFindings(report, maxFindings);
    summary.findings = findings;
    summary.omitted = omitted;
  }
  if (training) summary.findings.push(trainingFinding());
  return summary;
}

export function renderMarkdown(summary) {
  const lines = ["## Сводка аудита Lighthouse", "", `- Приложение: ${summary.appUrl}`];
  if (summary.runUrl) lines.push(`- Прогон: ${summary.runUrl}`);
  if (summary.status === "no-data") {
    lines.push(`- **Нет данных:** ${summary.reason}. Это не значит, что проблем нет или они исправлены.`);
  } else {
    lines.push(`- Lighthouse ${summary.lighthouseVersion}, отчёт от ${summary.fetchTime}`);
    const scores = Object.entries(summary.scores)
      .map(([id, score]) => `${id}: ${score == null ? "—" : Math.round(score * 100)}`)
      .join(", ");
    lines.push(`- Оценки: ${scores}`);
  }
  lines.push("", "### Находки", "");
  if (summary.findings.length === 0) {
    lines.push(summary.status === "ok" ? "Находок нет." : "Находки не определены: нет данных.");
  } else {
    lines.push("| Отпечаток | Категория | Оценка | Название |", "|---|---|---|---|");
    for (const f of summary.findings) {
      lines.push(`| \`${f.fingerprint}\` | ${f.category} | ${f.score} | ${f.title}${f.training ? " (учебная)" : ""} |`);
    }
  }
  if (summary.omitted.length > 0) {
    lines.push("", `Не вошли в лимит: ${summary.omitted.map((id) => `\`${id}\``).join(", ")}.`);
  }
  return `${lines.join("\n")}\n`;
}

function main() {
  const { REPORT_JSON, SUMMARY_DIR, APP_URL, NO_DATA_REASON, TRAINING, MAX_FINDINGS, RUN_URL } = process.env;
  if (!SUMMARY_DIR || !APP_URL) {
    console.error("Нужны переменные SUMMARY_DIR и APP_URL");
    process.exit(2);
  }
  let report = null;
  if (REPORT_JSON) {
    try {
      report = JSON.parse(readFileSync(REPORT_JSON, "utf8"));
    } catch (error) {
      if (!NO_DATA_REASON) process.env.NO_DATA_REASON = `отчёт не прочитан: ${error.message}`;
    }
  }
  const summary = buildSummary({
    report,
    appUrl: APP_URL,
    reason: process.env.NO_DATA_REASON,
    training: TRAINING === "true",
    maxFindings: Number(MAX_FINDINGS) || DEFAULT_MAX_FINDINGS,
    runUrl: RUN_URL || null,
  });
  writeFileSync(`${SUMMARY_DIR}/summary.json`, `${JSON.stringify(summary, null, 2)}\n`);
  writeFileSync(`${SUMMARY_DIR}/summary.md`, renderMarkdown(summary));
  console.log(`status=${summary.status} findings=${summary.findings.length} omitted=${summary.omitted.length}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
