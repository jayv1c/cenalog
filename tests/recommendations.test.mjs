import test from 'node:test';
import assert from 'node:assert/strict';
import { tasteSeeds, rankRecommendations } from '../src/store/recommendations.js';

const movie = (id, title, genres = ['Drama']) => ({ id, title, type: 'movie', genres });
test('usa notas e histórico, ignorando lista de desejos sem nota', () => {
  const seeds = tasteSeeds({
    a: { meta: movie('a', 'A'), watched: true, overallRating: 9 },
    b: { meta: movie('b', 'B'), watched: true, overallRating: 2 },
    c: { meta: movie('c', 'C'), watchlist: true },
  });
  assert.deepEqual(seeds.map((s) => s.item.id), ['a', 'b']);
  assert.ok(seeds[0].weight > 0 && seeds[1].weight < 0);
});
test('prioriza semelhantes e exclui títulos já registrados', () => {
  const a = movie('a', 'A');
  const seeds = tasteSeeds({ a: { meta: a, watched: true, overallRating: 10 } });
  const results = rankRecommendations([
    { item: a, seed: seeds[0] }, { item: movie('b', 'B', ['Terror']) },
    { item: movie('c', 'C'), seed: seeds[0] },
  ], seeds, { a: { meta: a } });
  assert.deepEqual(results.map((r) => r.item.id), ['c', 'b']);
  assert.equal(results[0].reason, 'A');
});
