/**
 * Расширение pi для аудита по расписанию (lighthouse-audit.yml): ограниченные оболочка и запись.
 *
 * Агент читает недоверенные данные (названия и описания аудитов страницы), поэтому ему разрешено
 * только то, что нужно сценарию:
 * - bash: `gh issue list|view|create|comment` и `gh pr list|view` — по одной простой команде,
 *   без |, ;, &&, >, $(...) и без смены репозитория (--repo): репозиторий задаёт GH_REPO;
 * - write: только внутри рабочего каталога (тело issue для --body-file).
 * Закрыть, отредактировать, удалить issue и менять код нельзя. Границей безопасности остаются
 * права токена (issues: write) и проверка результата скриптом без модели.
 *
 * Тест: `node --experimental-strip-types .github/pi/audit-bash.test.ts`.
 */
import { isAbsolute, relative, resolve } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const SHELL_SYNTAX = /[|;&<>`$(){}\\\n\r]/;

const ALLOWED: RegExp[] = [/^gh issue (list|view|create|comment)(\s|$)/, /^gh pr (list|view)(\s|$)/];

// --repo/-R: чужой репозиторий; --web/-w: браузер; --editor/-e: интерактивный редактор;
// --body-file -: чтение stdin (на раннере пусто, но зависание не нужно).
const FORBIDDEN_FLAGS = /(^|\s)(--repo(=|\s|$)|-R(\s|=|$)|--web(\s|$)|-w(\s|$)|--editor(\s|$)|-e(\s|$)|--recover(=|\s|$))/;

export function checkCommand(command: string): string | undefined {
  const cmd = command.trim();
  if (SHELL_SYNTAX.test(cmd)) {
    return "разрешены только простые команды без |, ;, &&, >, <, $(...). Тело issue пишите в файл и передавайте через --body-file.";
  }
  if (!ALLOWED.some((re) => re.test(cmd))) {
    return "разрешены только gh issue list|view|create|comment и gh pr list|view.";
  }
  if (FORBIDDEN_FLAGS.test(cmd)) return "флаг запрещён (--repo, --web, --editor, --recover).";
  return undefined;
}

export function checkWritePath(path: string, cwd: string): string | undefined {
  const target = resolve(cwd, path);
  const rel = relative(cwd, target);
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) return "запись разрешена только внутри рабочего каталога.";
  return undefined;
}

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event) => {
    const input = event.input as { command?: unknown; path?: unknown };
    if (event.toolName === "bash") {
      const reason = checkCommand(String(input.command ?? ""));
      return reason ? { block: true, reason: `Заблокировано: ${reason}` } : undefined;
    }
    if (event.toolName === "write") {
      const reason = checkWritePath(String(input.path ?? ""), process.cwd());
      return reason ? { block: true, reason: `Заблокировано: ${reason}` } : undefined;
    }
    return undefined;
  });
}
