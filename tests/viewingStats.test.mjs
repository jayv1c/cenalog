import test from 'node:test';
import assert from 'node:assert/strict';
import { viewingSourceStats } from '../src/store/viewingStats.js';

test('separa filmes e séries, conta episódios, sessões e ignora itens não vistos', () => {
  const library = {
    a: { meta: { type: 'movie' }, watched: true, viewingSource: 'Netflix',
      viewingSessions: [{ source: 'netflix' }, { source: 'Cinema' }] },
    b: { meta: { type: 'movie' }, watchlist: true, viewingSource: 'Max' },
    c: { meta: { type: 'series' }, seasonRecords: { 1: { episodes: {
      1: { watched: true, viewingSource: 'Max' },
      2: { progressMinutes: 12, viewingSource: 'Max' },
      3: { watched: true },
      4: { viewingSource: 'Cinema' },
    } } }, viewingSessions: [{ source: 'Prime Video' }] },
  };
  assert.deepEqual(viewingSourceStats(library, 'movie').top.map((r) => r.count), [2, 1]);
  const series = viewingSourceStats(library, 'series');
  assert.deepEqual(series.top.map((r) => r.label), ['Max', 'Prime Video']);
  assert.equal(series.unreported, 1);
});
test('limita o ranking a cinco meios', () => {
  const entries = Array.from({ length: 8 }, (_, i) => ({ meta: { type: 'movie' }, watched: true, viewingSource: 'Fonte ' + i }));
  assert.equal(viewingSourceStats(entries, 'movie').top.length, 5);
});
