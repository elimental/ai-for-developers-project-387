import assert from "node:assert/strict";
import { checkCommand } from "./readonly-bash.ts";

const ok = [
  "gh pr view 12 --comments",
  "gh pr diff 12",
  "gh pr checks 12",
  "gh issue view 3 --comments",
  "gh run view 123 --log-failed",
  "gh api repos/elimental/ai-for-developers-project-387/pulls/12/comments",
  "git diff origin/main...HEAD",
  "git log --oneline -n 20",
  "git show HEAD:REVIEW.md",
  "git status",
];
const blocked = [
  "rm -rf /",
  "gh pr diff 12 | head",
  "gh pr view 12; rm x",
  "gh pr view 12 && echo hi",
  "gh pr view 12 > out.txt",
  "gh pr view $(whoami)",
  "gh pr comment 12 --body x",
  "gh pr merge 12",
  "gh issue edit 3 --add-label x",
  "gh api -X POST repos/o/r/issues/1/comments",
  "gh api --method=DELETE repos/o/r/issues/1",
  "gh api repos/o/r/issues/1/comments -f body=x",
  "gh api repos/o/r/issues --input body.json",
  "git push origin main",
  "git commit -am x",
  "git checkout -- .",
  "git diff --output=x.patch",
  "cat .env",
  "curl https://example.com",
  "git log\nrm x",
];

for (const c of ok) assert.equal(checkCommand(c), undefined, `должна пройти: ${c}`);
for (const c of blocked) assert.notEqual(checkCommand(c), undefined, `должна блокироваться: ${c}`);
console.log(`ok: ${ok.length} разрешено, ${blocked.length} заблокировано`);
