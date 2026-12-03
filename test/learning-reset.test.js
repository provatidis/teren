import test from 'node:test';
import assert from 'node:assert/strict';
import { RESET_TOPICS, topicKeys, topicLessons, resetTopicProgress, noteReset, takeResetNote } from '../public/data/learning-reset.js';
import { LEARNING_COURSES, readLearningOverview, topicProgress } from '../public/data/learning-overview.js';

const memory = (entries = {}) => {
  const store = new Map(Object.entries(entries));
  return { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key), keys: () => [...store.keys()].sort() };
};
const record = completed => JSON.stringify({ version: 1, completed, drafts: {}, currentLesson: completed[0] });
const everything = () => memory({
  'degenerator-learning-liquidity-v1': record(['swap-impact', 'pool-share']), 'passiko-range-learning-v1': record(['range-width']),
  'passiko-applied-liquidity-v1': record(['fees-over-time']), 'teren-lending-learning-v1': record(['supply']),
  'teren-loop-learning-v1': record(['build']), 'teren-lst-learning-v1': record(['discount']), 'teren-yield-learning-v1': record(['split']),
  // Not lesson progress: none of these may go.
  'teren-learning-location-v1': 'lending.html#lesson=borrow', 'degenerator-experiments-v1': '{"version":1}', 'defi-sandbox-v1': '{}',
  'teren-experiment-location-v1': 'lending.html#loops',
});

test('a reset covers every lesson of its topic and starts again on the first one', () => {
  assert.deepEqual(Object.keys(RESET_TOPICS), ['liquidity', 'lending', 'yield']);
  assert.deepEqual(topicLessons('liquidity'), { count: 13, first: 'learn.html#lesson=swap-impact' });
  assert.deepEqual(topicLessons('lending'), { count: 8, first: 'lending.html#lesson=supply' });
  assert.deepEqual(topicLessons('yield'), { count: 4, first: 'yield-learn.html#lesson=split' });
  // The counts are the ones Home shows for each topic.
  for (const topic of Object.keys(RESET_TOPICS)) assert.equal(topicLessons(topic).count, topicProgress(readLearningOverview(() => memory()), topic).total);
  assert.deepEqual(topicLessons('unknown'), { count: 0, first: null });
});

test('resetting one topic clears all of its chapters and nothing else', () => {
  for (const topic of Object.keys(RESET_TOPICS)) {
    const storage = everything(), before = storage.keys();
    const own = topicKeys(topic);
    assert.deepEqual(own, LEARNING_COURSES.filter(course => course.topic === topic).map(course => course.key));
    assert.ok(own.length > 0);
    assert.equal(resetTopicProgress(topic, () => storage), true);
    assert.deepEqual(storage.keys(), before.filter(key => !own.includes(key)), topic);
    const overview = readLearningOverview(() => storage);
    for (const name of Object.keys(RESET_TOPICS)) assert.equal(topicProgress(overview, name).done > 0, name !== topic, topic + ' reset, reading ' + name);
  }
});

test('a reset that cannot be carried out says so and changes nothing', () => {
  const storage = everything(), before = storage.keys();
  assert.equal(resetTopicProgress('unknown', () => storage), false);
  assert.deepEqual(storage.keys(), before);
  assert.equal(resetTopicProgress('lending', () => { throw new Error('blocked'); }), false);
  // Storage that refuses to forget is reported, not assumed cleared.
  const stubborn = { ...everything(), removeItem() {} };
  assert.equal(resetTopicProgress('lending', () => stubborn), false);
});

test('the line shown after a reset is read once, for a known topic only', () => {
  const session = memory();
  assert.equal(takeResetNote(() => session), null);
  noteReset('lending', () => session);
  assert.equal(takeResetNote(() => session), 'lending');
  assert.equal(takeResetNote(() => session), null, 'A later reload shows no stale line.');
  session.setItem('teren-progress-reset-v1', 'constructor');
  assert.equal(takeResetNote(() => session), null);
  assert.equal(takeResetNote(() => { throw new Error('blocked'); }), null);
  assert.doesNotThrow(() => noteReset('lending', () => { throw new Error('blocked'); }));
});
