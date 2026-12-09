import { readdirSync } from 'fs';
import { basename, join } from 'path';
import { pathToFileURL } from 'url';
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

const emitsBootstrap = (path: string) =>
  compile(join(sourceRoot, path), {
    importers: [fromNodeModules],
    logger: Logger.silent,
  }).css.includes('[data-bs-theme=light]');

describe('stylesheets', () => {
  jest.setTimeout(120_000);

  it('emit Bootstrap only from index.scss, so no other one can paint over its overrides', () => {
    expect(stylesheets().filter(emitsBootstrap)).toEqual(['components/index.scss']);
  });
});
