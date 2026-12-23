/**
 * mongodb_import.js
 * Node.js ES-module Mongoose schema & batch importer matching LibraryHub backend conventions.
 * Does NOT run automatically against production; requires MONGO_URI and --execute flag.
 *
 * Usage (dry run):
 *   node question-bank/scripts/mongodb_import.js
 *
 * Usage (execute):
 *   MONGO_URI="mongodb://..." node question-bank/scripts/mongodb_import.js --execute
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_INPUT = path.resolve(__dirname, '..', 'master', 'master_questions.jsonl');
const EXECUTE = process.argv.includes('--execute');
const COLLECTION_NAME = process.env.QB_COLLECTION_NAME || 'qb_questions';
const BATCH_SIZE = Number(process.env.QB_BATCH_SIZE || 1000);

async function runDryCheck(inputPath) {
  let count = 0;
  const rl = readline.createInterface({
    input: fs.createReadStream(inputPath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    if (!line.trim()) continue;
    const rec = JSON.parse(line);
    if (!rec.questionId || !rec.normalizedHash) {
      throw new Error(`Invalid record missing questionId/normalizedHash at line ${count + 1}`);
    }
    count += 1;
  }
  console.log(`DRY RUN OK: Validated ${count.toLocaleString()} records for collection '${COLLECTION_NAME}'.`);
  console.log('Pass --execute with MONGO_URI set to write to MongoDB.');
}

async function main() {
  if (!fs.existsSync(DEFAULT_INPUT)) {
    console.error(`Input file not found: ${DEFAULT_INPUT}`);
    process.exit(1);
  }
  if (!EXECUTE) {
    await runDryCheck(DEFAULT_INPUT);
    return;
  }
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('MONGO_URI environment variable is required with --execute.');
    process.exit(1);
  }

  const mongoose = (await import('mongoose')).default;
  await mongoose.connect(mongoUri);
  const col = mongoose.connection.db.collection(COLLECTION_NAME);

  await col.createIndex({ questionId: 1 }, { unique: true, name: 'uniq_questionId' });
  await col.createIndex({ normalizedHash: 1 }, { unique: true, name: 'uniq_normalizedHash' });
  await col.createIndex({ subject: 1, topic: 1 }, { name: 'idx_subject_topic' });
  await col.createIndex({ examTags: 1 }, { name: 'idx_examTags' });
  await col.createIndex({ difficulty: 1 }, { name: 'idx_difficulty' });
  await col.createIndex({ availableLanguages: 1 }, { name: 'idx_availableLanguages' });
  await col.createIndex({ 'verification.reviewStatus': 1, status: 1 }, { name: 'idx_review_status' });

  const rl = readline.createInterface({
    input: fs.createReadStream(DEFAULT_INPUT, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let ops = [];
  let processed = 0;
  let upserted = 0;
  let modified = 0;

  for await (const line of rl) {
    if (!line.trim()) continue;
    const doc = JSON.parse(line);
    ops.push({
      updateOne: {
        filter: { questionId: doc.questionId },
        update: { $set: doc },
        upsert: true,
      },
    });
    if (ops.length >= BATCH_SIZE) {
      const res = await col.bulkWrite(ops, { ordered: false });
      upserted += res.upsertedCount || 0;
      modified += res.modifiedCount || 0;
      processed += ops.length;
      ops = [];
    }
  }
  if (ops.length > 0) {
    const res = await col.bulkWrite(ops, { ordered: false });
    upserted += res.upsertedCount || 0;
    modified += res.modifiedCount || 0;
    processed += ops.length;
  }

  await mongoose.disconnect();
  console.log(`IMPORT COMPLETE: processed=${processed}, upserted=${upserted}, modified=${modified}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
