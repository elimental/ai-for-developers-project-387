import assert from "node:assert/strict";
import { checkCommand, checkWritePath } from "./audit-bash.ts";

const ok = [
  "gh issue list --state all --label lighthouse-audit --limit 200 --json number,title,state,stateReason,body,url,closedByPullRequestsReferences",
  'gh issue list --state all --search "meta-description in:title,body" --json number,title,state,url',
  "gh issue view 18 --comments",
  'gh issue create --title "[Lighthouse] Нет meta description" --body-file body.md --label lighthouse-audit --label needs-triage',
  "gh issue comment 20 --body-file comment.md",
  "gh pr list --state all --search meta-description --json number,title,state,url",
  "gh pr view 19",
];
const blocked = [
  "rm -rf /",
  "cat /proc/self/environ",
  "env",
  "curl https://example.com",
  "gh issue close 18",
  "gh issue edit 18 --add-label x",
  "gh issue delete 18",
  "gh issue create --repo other/repo --title x --body-file b.md",
  "gh issue create -R other/repo --title x --body-file b.md",
  "gh issue create --web",
  "gh issue create --title x --editor",
  "gh pr merge 19",
  "gh pr comment 19 --body x",
  "gh api repos/o/r/issues",
  "gh secret list",
  "gh issue list | head",
  "gh issue list; rm x",
  "gh issue list && echo hi",
  "gh issue list > out.txt",
  "gh issue view $(whoami)",
  "gh issue view 1\nrm x",
  'gh issue create --title "x" --body "<!-- marker -->"',
];

for (const c of ok) assert.equal(checkCommand(c), undefined, `должна пройти: ${c}`);
for (const c of blocked) assert.notEqual(checkCommand(c), undefined, `должна блокироваться: ${c}`);

const cwd = "/tmp/agent-work";
for (const p of ["body.md", "./body.md", "sub/body.md", "/tmp/agent-work/body.md"]) {
  assert.equal(checkWritePath(p, cwd), undefined, `запись должна пройти: ${p}`);
}
for (const p of ["../x.md", "/etc/passwd", "/tmp/agent-work/../x", "/tmp/agent-workx/a", ".", ""]) {
  assert.notEqual(checkWritePath(p, cwd), undefined, `запись должна блокироваться: ${p}`);
}
console.log("audit-bash: ok");
