import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
after(() => server.close());
const { localDate, validDate } = await server.ssrLoadModule('/src/store/dates.js');
const { getSeriesProgress, getEffectiveRating } = await server.ssrLoadModule('/src/store/useLibrary.js');
const { normalizeTvmazeShow } = await server.ssrLoadModule('/src/api/catalog.js');

test('datas inválidas e anos bissextos', () => {
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2025-02-29'), false);
  assert.equal(validDate('2026-13-01'), false);
  assert.equal(localDate(new Date(2026, 0, 2, 12)), '2026-01-02');
});

test('progresso parcial aparece antes do próximo episódio', () => {
  const entry = { meta: { runtime: 40, seasons: [{ number: 1, episodes: [
    { number: 1, runtime: 40 }, { number: 2, runtime: 40 },
  ] }] }, seasonRecords: { 1: { episodes: { 2: { progressMinutes: 20 } } } } };
  const p = getSeriesProgress(entry);
  assert.equal(p.inProgress, true);
  assert.equal(p.watchedEps, 0);
  assert.equal(p.watchedMinutes, 20);
  assert.equal(p.pct, 25);
  assert.equal(p.nextEp.episode.number, 2);
});

test('série concluída e nota geral', () => {
  const entry = { meta: { seasons: [{ number: 1, episodes: [{ number: 1, runtime: 30 }] }] },
    seasonRecords: { 1: { episodes: { 1: { watched: true, rating: 8 } } } } };
  assert.equal(getSeriesProgress(entry).completed, true);
  assert.equal(getEffectiveRating(entry), 8);
});

test('período de séries encerradas e em andamento', () => {
  const ended = normalizeTvmazeShow({ id: 1, name: 'Teste', status: 'Ended', premiered: '2005-01-01', ended: '2017-01-01' });
  assert.equal(ended.seriesEnded, true);
  assert.equal(ended.year, 2005);
  assert.equal(ended.endYear, 2017);
  const running = normalizeTvmazeShow({ id: 2, status: 'Running', premiered: '2020-01-01' });
  assert.equal(running.seriesEnded, false);
  assert.equal(running.endYear, null);
});
