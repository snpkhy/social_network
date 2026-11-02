import { config } from '@repo/eslint-config/react-internal';
import globals from 'globals';

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    ignores: ['dist/**', '.expo/**', 'expo-env.d.ts'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lucide-react-native',
              message:
                "The barrel bundles every icon (3 MB). Import one icon: `import X from 'lucide-react-native/icons/x'`.",
              allowTypeImports: true,
            },
            {
              name: 'react-native',
              importNames: [
                'TouchableOpacity',
                'TouchableHighlight',
                'TouchableWithoutFeedback',
                'Button',
              ],
              message: 'Use Pressable with a semantic `role`.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          // На вебі Pressable без role — звичайний div: його не знайде
          // скрінрідер і Playwright `getByRole('button')` (W2).
          selector:
            "JSXOpeningElement[name.name='Pressable']:not(:has(JSXAttribute[name.name='role']))",
          message:
            'Every Pressable needs a semantic `role` ("button", "link", …).',
        },
      ],
    },
  },
  {
    // CommonJS: Metro, config plugins, scripts
    files: ['**/*.{js,cjs}'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: globals.node,
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
