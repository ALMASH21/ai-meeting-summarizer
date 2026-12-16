/**
 * Query-plan review (Phase 6).
 *
 *   npm run query-plans
 *
 * Prints MongoDB's winning plan for the two hottest reads:
 *   1. "my meetings, newest first"  -> { owner, date }
 *   2. full-text search             -> text index
 *
 * Run it against a database with representative data. The important numbers
 * are `docsExamined` vs `nReturned` (should be close) and `stage: IXSCAN` /
 * `TEXT_MATCH` rather than `COLLSCAN`.
 */
const mongoose = require('mongoose');
const config = require('../src/config/env');
const Meeting = require('../src/models/Meeting');

function summarise(label, explain) {
  const plan = explain.queryPlanner?.winningPlan || {};
  const stats = explain.executionStats || {};
  const stages = [];
  let node = plan;
  while (node) {
    if (node.stage) stages.push(node.stage);
    node = node.inputStage || node.inputStages?.[0];
  }

  console.log(`\n${label}`);
  console.log(`  stages        : ${stages.join(' -> ') || '(unknown)'}`);
  console.log(`  keysExamined  : ${stats.totalKeysExamined ?? 'n/a'}`);
  console.log(`  docsExamined  : ${stats.totalDocsExamined ?? 'n/a'}`);
  console.log(`  nReturned     : ${stats.nReturned ?? 'n/a'}`);
  console.log(`  executionTime : ${stats.executionTimeMillis ?? 'n/a'}ms`);
}

async function main() {
  await mongoose.connect(config.mongoUri);
  await Meeting.init();

  const owner = new mongoose.Types.ObjectId();

  const listPlan = await Meeting.find({ owner })
    .sort({ date: -1, _id: -1 })
    .limit(10)
    .explain('executionStats');
  summarise('LIST  /meetings (owner + date)', listPlan);

  const searchPlan = await Meeting.find(
    { owner, $text: { $search: 'roadmap' } },
    { score: { $meta: 'textScore' } }
  )
    .sort({ score: { $meta: 'textScore' }, date: -1 })
    .limit(10)
    .explain('executionStats');
  summarise('SEARCH /meetings/search?q=roadmap (text index)', searchPlan);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
