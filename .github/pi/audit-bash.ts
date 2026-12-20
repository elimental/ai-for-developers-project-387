/**
 * Расширение pi для аудита по расписанию (lighthouse-audit.yml): ограниченные оболочка и запись.
 *
 * Агент читает недоверенные данные (названия и описания аудитов страницы), поэтому ему разрешено
 * только то, что нужно сценарию:
 * - bash: `gh issue list|view|create|comment` и `gh pr list|view` — по одной простой команде,
 *   без |, ;, &&, >, $(...) и без смены репозитория (--repo): репозиторий задаёт GH_REPO;
 * - --body-file: только простое имя файла в рабочем каталоге (не /proc/self/environ, не пути);
 * - read, grep, find, ls, write: только внутри рабочего каталога (тело issue для --body-file).
 * Закрыть, отредактировать, удалить issue и менять код нельзя. Границей безопасности остаются
 * права токена (issues: write) и проверка результата скриптом без модели.
 *
 * Тест: `node --experimental-strip-types .github/pi/audit-bash.test.ts`.
 */
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const SHELL_SYNTAX = /[|;&<>`$(){}\\\n\r]/;

const ALLOWED: RegExp[] = [/^gh issue (list|view|create|comment)(\s|$)/, /^gh pr (list|view)(\s|$)/];

// Разбор простой команды на слова с учётом кавычек (подстановки и экранирование уже отсечены SHELL_SYNTAX).
function tokenize(cmd: string): string[] | undefined {
  const tokens: string[] = [];
  let cur = "";
  let has = false;
  let quote: string | null = null;
  for (const ch of cmd) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (has || cur) tokens.push(cur);
      cur = "";
      has = false;
    } else {
      cur += ch;
      has = true;
    }
  }
  if (quote) return undefined; // незакрытая кавычка
  if (has || cur) tokens.push(cur);
  return tokens;
}

// Запрещены: --repo/-R (чужой репозиторий), --web/-w (браузер), --editor/-e (интерактивный редактор),
// --recover. Проверяются слова команды после снятия кавычек, а не подстроки: текст названия issue
// со словом «-e» внутри длинной строки команду не ломает.
const FORBIDDEN_TOKEN = /^(--repo(=.*)?|-R.*|--web|-w|--editor|-e|--recover(=.*)?)$/;
// Файл тела — простое имя в рабочем каталоге: так /proc/self/environ, ../x и ~/.config в issue не попадут.
const BODY_FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function checkCommand(command: string): string | undefined {
  const cmd = command.trim();
  if (SHELL_SYNTAX.test(cmd)) {
    return "разрешены только простые команды без |, ;, &&, >, <, $(...). Тело issue пишите в файл и передавайте через --body-file.";
  }
  if (!ALLOWED.some((re) => re.test(cmd))) {
    return "разрешены только gh issue list|view|create|comment и gh pr list|view.";
  }
  const tokens = tokenize(cmd);
  if (!tokens) return "незакрытая кавычка.";
  for (const token of tokens) {
    if (FORBIDDEN_TOKEN.test(token)) return "флаг запрещён (--repo, --web, --editor, --recover).";
    // Склеенные короткие флаги (-eRx, -we) могут скрыть -R/-e/-w; единственный допустимый кластер — -F<имя файла>.
    if (/^-[A-Za-z]./.test(token) && !token.startsWith("-F")) return "склеенные короткие флаги запрещены: пишите флаги по отдельности.";
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    let value: string | undefined;
    if (token === "--body-file" || token === "-F") value = tokens[i + 1];
    else if (token.startsWith("--body-file=")) value = token.slice("--body-file=".length);
    else if (/^-F./.test(token)) value = token.slice(2);
    else continue;
    if (value === undefined || !BODY_FILE_NAME.test(value)) {
      return "--body-file: только имя файла в рабочем каталоге (например, body.md), без путей и stdin.";
    }
  }
  return undefined;
}

// Путь инструмента (write, а также read/grep/find/ls) должен оставаться внутри рабочего каталога:
// иначе агент прочитает /proc/self/environ или файлы раннера.
export function checkPath(path: string, cwd: string, allowRoot = false): string | undefined {
  const rel = relative(cwd, resolve(cwd, path));
  if (rel === "") return allowRoot ? undefined : "нужен путь к файлу внутри рабочего каталога.";
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return "доступ разрешён только внутри рабочего каталога.";
  return undefined;
}

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event) => {
    const input = event.input as { command?: unknown; path?: unknown };
    let reason: string | undefined;
    if (event.toolName === "bash") {
      reason = checkCommand(String(input.command ?? ""));
    } else if (event.toolName === "write") {
      reason = checkPath(String(input.path ?? ""), process.cwd());
    } else if (["read", "grep", "find", "ls"].includes(event.toolName)) {
      // Путь не задан — инструмент работает в рабочем каталоге.
      reason = checkPath(String(input.path ?? "."), process.cwd(), true);
    }
    return reason ? { block: true, reason: `Заблокировано: ${reason}` } : undefined;
  });
}
