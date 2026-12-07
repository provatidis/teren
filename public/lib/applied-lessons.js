export const APPLIED_IDS = Object.freeze(['fees-over-time', 'claim-tokens', 'period-vs-holding']);
// Lesson 2 once had another subject and another address. Old links and saved
// progress open the lesson that replaced it.
const FORMER_IDS = Object.freeze({ 'between-samples': 'claim-tokens' });
export const currentAppliedId = id => FORMER_IDS[id] ?? id;
export function appliedLessonFromHash(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const id = currentAppliedId(params.get('applied'));
  return APPLIED_IDS.includes(id) && params.getAll('applied').length === 1 && [...params.keys()].every(key => key === 'applied') ? id : null;
}
// One question follows the figure, and one of its answers is right.
export const checkAppliedUnderstanding = (lesson, application) => ({ passed: application === lesson.application.correct });
