import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSummary, collectFindings, renderMarkdown } from "./lighthouse-summary.mjs";

const report = {
  lighthouseVersion: "13.9.1",
  fetchTime: "2026-12-20T08:00:00.000Z",
  categories: {
    seo: { score: 0.82, auditRefs: [{ id: "meta-description" }, { id: "robots-txt" }, { id: "viewport" }] },
    performance: { score: 1, auditRefs: [{ id: "unused-javascript" }, { id: "render-blocking-insight" }] },
  },
  audits: {
    "meta-description": { score: 0, scoreDisplayMode: "binary", title: "Нет meta description", description: "Описание" },
    "robots-txt": { score: 0, scoreDisplayMode: "binary", title: "robots.txt невалиден" },
    viewport: { score: 1, scoreDisplayMode: "binary", title: "viewport" },
    "unused-javascript": { score: 0.5, scoreDisplayMode: "metricSavings", title: "Unused JS", displayValue: "Est savings of 12 KiB" },
    "render-blocking-insight": { score: 0, scoreDisplayMode: "numeric", title: "Render-blocking" },
    // не входит ни в одну категорию — пропускается
    orphan: { score: 0, scoreDisplayMode: "binary", title: "Сирота" },
    // информационный — пропускается
    "total-byte-weight": { score: 0, scoreDisplayMode: "informative", title: "Вес" },
  },
};

test("находки: оценка < 1, только аудиты категорий, порядок по оценке и id", () => {
  const { findings, omitted } = collectFindings(report, 10);
  assert.deepEqual(
    findings.map((f) => f.fingerprint),
    ["lighthouse:meta-description", "lighthouse:render-blocking-insight", "lighthouse:robots-txt", "lighthouse:unused-javascript"],
  );
  assert.deepEqual(omitted, []);
  assert.equal(findings[0].category, "seo");
});

test("лимит находок: лишние уходят в omitted, набор стабилен между запусками", () => {
  const first = collectFindings(report, 2);
  const second = collectFindings(structuredClone(report), 2);
  assert.deepEqual(first, second);
  assert.equal(first.findings.length, 2);
  assert.deepEqual(first.omitted, ["lighthouse:robots-txt", "lighthouse:unused-javascript"]);
});

test("нет отчёта — это «нет данных», а не «находок нет»", () => {
  const summary = buildSummary({ report: null, appUrl: "https://app.example", reason: "HTTP 503" });
  assert.equal(summary.status, "no-data");
  assert.equal(summary.findings.length, 0);
  const md = renderMarkdown(summary);
  assert.match(md, /Нет данных:\*\* HTTP 503/);
  assert.match(md, /не значит, что проблем нет или они исправлены/);
  assert.doesNotMatch(md, /Находок нет\./);
});

test("отчёт без находок: статус ok и явное «Находок нет»", () => {
  const clean = { ...report, audits: { viewport: report.audits.viewport } };
  const summary = buildSummary({ report: clean, appUrl: "https://app.example" });
  assert.equal(summary.status, "ok");
  assert.match(renderMarkdown(summary), /Находок нет\./);
});

test("учебная находка помечена и добавляется сверх лимита", () => {
  const summary = buildSummary({ report, appUrl: "https://app.example", training: true, maxFindings: 1 });
  const training = summary.findings.find((f) => f.training);
  assert.equal(training.fingerprint, "lighthouse:training-demo");
  assert.match(training.title, /УЧЕБНАЯ/);
  assert.equal(summary.findings.length, 2);
  assert.match(renderMarkdown(summary), /\(учебная\)/);
});

test("учебная находка при недоступном приложении не скрывает «нет данных»", () => {
  const summary = buildSummary({ report: null, appUrl: "https://app.example", reason: "таймаут", training: true });
  assert.equal(summary.status, "no-data");
  assert.equal(summary.findings.length, 1);
});

test("runtimeError в отчёте — это «нет данных»", () => {
  const broken = { ...report, runtimeError: { code: "NO_FCP", message: "страница пуста" } };
  const summary = buildSummary({ report: broken, appUrl: "https://app.example" });
  assert.equal(summary.status, "no-data");
  assert.match(summary.reason, /NO_FCP/);
  assert.equal(summary.findings.length, 0);
});
