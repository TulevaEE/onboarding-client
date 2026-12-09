import { readdirSync } from 'fs';
import { basename, join } from 'path';
import { pathToFileURL } from 'url';
import postcss from 'postcss';
import { compile, Logger } from 'sass';

const sourceRoot = __dirname;

const fromNodeModules = {
  findFileUrl: (url: string) =>
    url.startsWith('~')
      ? new URL(pathToFileURL(join(sourceRoot, '..', 'node_modules', url.slice(1))).href)
      : null,
};

const isPartial = (path: string) => basename(path).startsWith('_');

const isStylesheet = (path: string) => path.endsWith('.scss') && !isPartial(path);

const stylesheets = () =>
  readdirSync(sourceRoot, { recursive: true, encoding: 'utf8' }).filter(isStylesheet).sort();

const compiled = (path: string) =>
  compile(join(sourceRoot, path), {
    importers: [fromNodeModules],
    logger: Logger.silent,
  }).css;

const emitsBootstrap = (path: string) => compiled(path).includes('[data-bs-theme=light]');

const winningValue = (css: string, selector: string, property: string) => {
  let value: string | undefined;
  postcss.parse(css).walkRules((rule) => {
    if (rule.parent?.type === 'root' && rule.selectors.includes(selector)) {
      rule.walkDecls(property, (declaration) => {
        value = declaration.value;
      });
    }
  });
  return value;
};

describe('stylesheets', () => {
  jest.setTimeout(120_000);

  it('emit Bootstrap only from index.scss, so no other one can paint over its overrides', () => {
    expect(stylesheets().filter(emitsBootstrap)).toEqual(['components/index.scss']);
  });

  it('balance the lines of every page title', () => {
    expect(winningValue(compiled('components/index.scss'), 'h1', 'text-wrap')).toBe('balance');
  });
});
