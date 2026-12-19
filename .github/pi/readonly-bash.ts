/**
 * Расширение pi для авторевью: оболочка только для чтения.
 *
 * Разрешены `gh pr view|diff|checks|list`, `gh issue view|list`, `gh run view|list`,
 * `gh api` (только GET) и `git diff|log|show|status|blame|ls-files|rev-parse`.
 * Всё остальное, а также конвейеры, перенаправления и подстановки блокируются:
 * ревьюеру нужно просить команды без `|`, `;`, `&&`, `>` и `$(...)`.
 * Правки файлов отключены отдельно: воркфлоу запускает pi с `--tools read,grep,find,ls,bash`.
 *
 * Тест: `node --experimental-strip-types .github/pi/readonly-bash.test.ts`.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Любые операторы и подстановки оболочки: команда должна быть одной простой командой.
const SHELL_SYNTAX = /[|;&<>`$(){}\\\n\r]/;

const ALLOWED: RegExp[] = [
  /^gh pr (view|diff|checks|list|status)(\s|$)/,
  /^gh issue (view|list)(\s|$)/,
  /^gh run (view|list)(\s|$)/,
  /^gh api(\s|$)/,
  /^git (diff|log|show|status|blame|ls-files|rev-parse|merge-base|rev-list)(\s|$)/,
];

// Флаги, которые превращают разрешённую команду в запись.
const FORBIDDEN_FLAGS = /(^|\s)(--output(=|\s|$)|-o\s|--ext-diff|--watch|--web|-w(\s|$))/;
// gh api: метод отличный от GET и любые поля тела делают запрос записывающим.
const GH_API_WRITE = /(^|\s)(-X|--method)(=|\s+)(?!GET\b)|(^|\s)(-f|-F|--field|--raw-field|--input)(=|\s|$)/i;

export function checkCommand(command: string): string | undefined {
  const cmd = command.trim();
  if (SHELL_SYNTAX.test(cmd)) {
    return "в авторевью разрешены только простые команды без |, ;, &&, >, $(...). Выполните команды по одной.";
  }
  if (!ALLOWED.some((re) => re.test(cmd))) {
    return "команда не входит в список только-чтение: gh pr/issue/run view|diff|checks|list, gh api (GET), git diff|log|show|status.";
  }
  if (FORBIDDEN_FLAGS.test(cmd)) return "флаг запрещён в режиме только чтения.";
  if (cmd.startsWith("gh api") && GH_API_WRITE.test(cmd)) return "gh api: разрешены только GET-запросы без полей тела.";
  return undefined;
}

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event) => {
    if (event.toolName !== "bash") return undefined;
    const reason = checkCommand(String((event.input as { command?: unknown }).command ?? ""));
    return reason ? { block: true, reason: `Заблокировано: ${reason}` } : undefined;
  });
}
