import dotenv from 'dotenv';
import mongoose from 'mongoose';
import EventPlan from '../models/EventPlan.js';

dotenv.config();

/**
 * Non-destructive audit script:
 * Lists standalone EventPlans (no `booking` link) that appear to duplicate
 * an existing booking-linked EventPlan for the same user.
 *
 * Usage: node scripts/listDuplicateEventPlans.js
 */
const run = async () => {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not set in server/.env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const bookedPlans = await EventPlan.find({ booking: { $ne: null } }).lean();
  const standalonePlans = await EventPlan.find({
    $or: [{ booking: null }, { booking: { $exists: false } }],
  }).lean();

  const normalize = (s) => String(s || '').trim().toLowerCase();

  let found = 0;
  for (const bp of bookedPlans) {
    const bpTitle = normalize(bp.title);
    const bpDate = bp.eventDate ? new Date(bp.eventDate).toISOString().slice(0, 10) : null;

    const matches = standalonePlans.filter((sp) => {
      if (String(sp.user) !== String(bp.user)) return false;
      const sameTitle = bpTitle && normalize(sp.title) === bpTitle;
      const spDate = sp.eventDate ? new Date(sp.eventDate).toISOString().slice(0, 10) : null;
      const sameDate = bpDate && spDate && spDate === bpDate;
      return sameTitle || sameDate;
    });

    if (matches.length > 0) {
      found += matches.length;
      console.log(`\nBooking-linked Plan: ${bp._id} | "${bp.title}" | booking=${bp.booking}`);
      for (const m of matches) {
        console.log(
          `  -> Possible orphan duplicate: ${m._id} | "${m.title}" | type=${m.eventType || 'N/A'} | date=${
            m.eventDate ? new Date(m.eventDate).toISOString().slice(0, 10) : 'N/A'
          } | budget=${m.totalBudget || 0}`
        );
      }
    }
  }

  console.log(`\nDone. Total possible orphan duplicates found: ${found}. (No records were modified or deleted.)`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('Audit failed:', err.message);
  process.exit(1);
});
