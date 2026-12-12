import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyRepos } from '../scripts/lib/classify.mjs';

const config = {
  pagesBase: 'https://ychung1998.github.io/',
  groups: [
    { name: '🛠 工具', items: [{ repo: 'newsticker' }, { title: '碩士論文', url: 'https://hdl.handle.net/x' }] },
    { name: '🎮 遊戲', source: 'games' },
  ],
  elsewhere: ['portfolio'],
  hidden: ['langchain'],
};
const games = [{ id: 'gomoku', url: 'https://ychung1998.github.io/gomoku/' }, { id: 'solve24', url: 'https://solve24.example/' }];
const repo = (name, extra = {}) => ({ name, fork: false, ...extra });

test('every repo lands in exactly one bucket; unknown ones are reported', () => {
  const r = classifyRepos([repo('newsticker'), repo('gomoku'), repo('portfolio'), repo('langchain', { fork: true }), repo('brand-new')], config, games);
  assert.deepEqual(r.shown, ['newsticker']);
  assert.deepEqual(r.viaGames, ['gomoku']);
  assert.deepEqual(r.elsewhere, ['portfolio']);
  assert.deepEqual(r.hidden, ['langchain']);
  assert.deepEqual(r.unclassified, ['brand-new']);
});

test('repo names match case-insensitively (GitHub names are case-insensitive)', () => {
  const r = classifyRepos([repo('NewsTicker')], config, games);
  assert.deepEqual(r.shown, ['NewsTicker']);
  assert.deepEqual(r.unclassified, []);
});

test('config entries that point to missing repos are reported as stale', () => {
  const r = classifyRepos([repo('portfolio')], config, games);
  assert.deepEqual(r.missing.sort(), ['langchain', 'newsticker']);
});

test('a repo listed in two buckets is a config error', () => {
  const bad = { ...config, hidden: ['newsticker'] };
  assert.throws(() => classifyRepos([repo('newsticker')], bad, games), /newsticker/);
});
