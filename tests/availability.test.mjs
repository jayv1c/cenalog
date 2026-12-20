import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeAvailability } from '../src/store/availability.js';

test('agrupa meios e separa estreia recente e futura', () => {
  const result = summarizeAvailability({
    flatrate: [{ provider_id: 1, provider_name: 'Netflix' }, { provider_id: 1, provider_name: 'Netflix' }],
    rent: [{ provider_id: 2, provider_name: 'Loja' }],
    link: 'https://www.themoviedb.org/movie/1/watch?locale=BR',
  }, [
    { type: 3, release_date: '2026-12-12T00:00:00Z' },
    { type: 2, release_date: '2027-01-10T00:00:00Z' },
    { type: 4, release_date: '2026-12-19' },
  ], '2026-12-20', '2026-11-22');
  assert.deepEqual(result.providers, [{ label: 'Assinatura', names: ['Netflix'] }, { label: 'Aluguel', names: ['Loja'] }]);
  assert.equal(result.recent, '2026-12-12');
  assert.equal(result.upcoming, '2027-01-10');
  assert.ok(result.link);
});
test('ignora links externos não confiáveis e estreias antigas', () => {
  const result = summarizeAvailability({ link: 'javascript:alert(1)' },
    [{ type: 3, release_date: '2020-01-01' }], '2026-12-20', '2026-11-22');
  assert.deepEqual(result, { providers: [], recent: null, upcoming: null, link: null });
});
