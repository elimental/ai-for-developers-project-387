import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

const TEST_FNS = new Set(['it', 'test', 'describe'])

function calleeRoot(callee) {
  while (callee.type === 'MemberExpression') callee = callee.object
  return callee.type === 'Identifier' ? callee.name : null
}

// Пустая строка обязательна перед it()/test()/describe(), если это не первый оператор блока.
const blankLineBeforeTest = {
  meta: {
    type: 'layout',
    schema: [],
    fixable: 'whitespace',
    messages: { missing: 'Нужна пустая строка перед {{name}}().' },
  },
  create(context) {
    const sourceCode = context.sourceCode
    return {
      ExpressionStatement(node) {
        const call = node.expression
        if (call.type !== 'CallExpression') return
        const name = calleeRoot(call.callee)
        if (!name || !TEST_FNS.has(name)) return
        const siblings = node.parent.body ?? node.parent.consequent
        if (!Array.isArray(siblings) || siblings[0] === node) return
        const before = sourceCode.getTokenBefore(node, { includeComments: true })
        if (!before || node.loc.start.line - before.loc.end.line >= 2) return
        context.report({
          node,
          messageId: 'missing',
          data: { name },
          fix: (fixer) => fixer.insertTextBefore(node, '\n'),
        })
      },
    }
  },
}

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },
  {
    files: ['src/test/**/*.{ts,tsx}'],
    plugins: { local: { rules: { 'blank-line-before-test': blankLineBeforeTest } } },
    rules: { 'local/blank-line-before-test': 'error' },
  },
  {
    ignores: ['src/api/generated/**', 'dist/**'],
  },
)
