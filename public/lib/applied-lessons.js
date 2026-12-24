export const APPLIED_IDS = Object.freeze(['fees-over-time', 'claim-tokens', 'period-vs-holding']);
// Lesson 2 once had another subject and another name. Progress saved under it
// belongs to the lesson that replaced it.
const FORMER_IDS = Object.freeze({ 'between-samples': 'claim-tokens' });
export const currentAppliedId = id => FORMER_IDS[id] ?? id;
// One question follows the figure, and one of its answers is right.
export const checkAppliedUnderstanding = (lesson, application) => ({ passed: application === lesson.application.correct });
