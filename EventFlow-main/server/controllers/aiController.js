import { GoogleGenAI } from '@google/genai';
import OrganizerProfile from '../models/OrganizerProfile.js';
import EventPlan from '../models/EventPlan.js';
import '../models/Category.js';

// Read GEMINI_MODEL at call time so .env values loaded via dotenv are always respected.
const getGeminiModels = () =>
  (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite,gemini-3.8-flash')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

const BUDGET_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    costBreakdown: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          estimatedCost: { type: 'number' },
          percentage: { type: 'number' },
          tips: { type: 'string' },
        },
        required: ['category', 'estimatedCost', 'percentage', 'tips'],
      },
    },
    totalEstimated: { type: 'number' },
    suggestions: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['costBreakdown', 'totalEstimated', 'suggestions'],
};

const isPlaceholderKey = (key) => {
  if (!key || typeof key !== 'string') return true;
  const trimmed = key.trim();
  return !trimmed || trimmed.includes('placeholder') || trimmed === 'your_gemini_api_key_here';
};

/**
 * Normalize Gemini cost breakdown so:
 * - Always includes a Contingency category
 * - Percentages are integers summing to 100
 * - estimatedCost = Math.round(totalBudget * percentage / 100)
 * - totalEstimated equals totalBudget exactly (rounding remainder goes to Contingency)
 */
const normalizeBreakdown = (rawItems, totalBudget) => {
  const items = Array.isArray(rawItems)
    ? rawItems
        .filter((item) => item && typeof item === 'object' && item.category)
        .map((item) => ({
          category: String(item.category).trim(),
          percentage: Math.max(0, Number(item.percentage) || 0),
          tips: String(item.tips || '').trim(),
        }))
    : [];

  if (items.length === 0) {
    throw new Error('Gemini returned an empty cost breakdown.');
  }

  // Ensure Contingency exists
  let contingencyIndex = items.findIndex((i) => i.category.toLowerCase().includes('contingency'));
  if (contingencyIndex === -1) {
    items.push({
      category: 'Contingency',
      percentage: 5,
      tips: 'Buffer reserved for unexpected expenses or last-minute changes.',
    });
    contingencyIndex = items.length - 1;
  }

  // Normalize percentages to integers summing to 100
  const pctSum = items.reduce((s, i) => s + i.percentage, 0);
  if (pctSum <= 0) {
    throw new Error('Gemini returned invalid percentages.');
  }
  items.forEach((i) => {
    i.percentage = Math.max(1, Math.round((i.percentage / pctSum) * 100));
  });

  const normalizedPctSum = items.reduce((s, i) => s + i.percentage, 0);
  const pctDiff = 100 - normalizedPctSum;
  items[contingencyIndex].percentage = Math.max(1, items[contingencyIndex].percentage + pctDiff);

  // If contingency adjustment went negative or wasn't enough, balance on the largest item
  const finalPctSum = items.reduce((s, i) => s + i.percentage, 0);
  if (finalPctSum !== 100) {
    const largestIdx = items.reduce((maxI, cur, idx, arr) => (cur.percentage > arr[maxI].percentage ? idx : maxI), 0);
    items[largestIdx].percentage += 100 - finalPctSum;
  }

  // Compute estimatedCost and ensure exact totalBudget sum
  const result = items.map((i) => ({
    category: i.category,
    percentage: i.percentage,
    estimatedCost: Math.round((totalBudget * i.percentage) / 100),
    tips: i.tips,
  }));

  const currentTotal = result.reduce((s, i) => s + i.estimatedCost, 0);
  const costDiff = totalBudget - currentTotal;
  result[contingencyIndex].estimatedCost += costDiff;

  return {
    costBreakdown: result,
    totalEstimated: result.reduce((s, i) => s + i.estimatedCost, 0),
  };
};

export const getBudgetPlan = async (req, res) => {
  try {
    const {
      eventType,
      guestCount,
      budget,
      city,
      priorityDescription = '',
      topPriority = '',
      planId = null,
    } = req.body;

    const guests = Number(guestCount);
    const totalBudget = Math.round(Number(budget));

    if (!eventType || !Number.isFinite(guests) || guests < 1 || !Number.isFinite(totalBudget) || totalBudget <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid eventType, guestCount (>= 1), and budget (> 0) are required.',
      });
    }

    // Verify access if linking to an existing EventPlan (read-only check; never creates a plan or touches expenses)
    let linkedPlan = null;
    if (planId) {
      linkedPlan = await EventPlan.findById(planId);
      if (!linkedPlan) {
        return res.status(404).json({ success: false, message: 'Event plan not found.' });
      }
      const uid = String(req.user?._id || '');
      const canView =
        req.user?.role === 'admin' ||
        String(linkedPlan.user) === uid ||
        (linkedPlan.organizer && String(linkedPlan.organizer) === uid);
      if (!canView) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to generate an AI budget for this event plan.',
        });
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (isPlaceholderKey(apiKey)) {
      return res.status(503).json({
        success: false,
        message:
          'Gemini API key is not configured. Please set a valid GEMINI_API_KEY in server/.env and restart the backend, then retry.',
      });
    }

    const topPriorityText = typeof topPriority === 'string' ? topPriority.trim() : '';
    const priorityDescriptionText = typeof priorityDescription === 'string' ? priorityDescription.trim() : '';

    const prompt = `Create a realistic event budget plan in Bangladeshi Taka (BDT) for the Bangladesh market.

Event Details:
- Event Type: ${eventType}
- Guest Count: ${guests}
- City: ${city || 'Dhaka'}
- Total Budget: ${totalBudget} BDT
- Top Priority Category: ${topPriorityText || 'None specified (produce a balanced plan)'}
- Client Priority Description: ${priorityDescriptionText || 'None provided (produce a balanced plan)'}

Rules:
1. If a Top Priority Category is provided, give that category a noticeably HIGHER budget percentage than it would get in a balanced plan, and reduce lower-priority categories accordingly.
2. If a Client Priority Description is provided (for example "catering is my first priority, keep decoration simple"), follow it clearly in BOTH the percentage allocation and the tips/suggestions. Mention the described priority explicitly in relevant tips/suggestions.
3. If Top Priority Category and/or Client Priority Description are missing or empty, produce a sensible balanced plan for this event type and guest count.
4. Always include a "Contingency" category (at least 3-5%).
5. Percentages must be integers summing to exactly 100.
6. estimatedCost for each item must be consistent with its percentage of the total budget.
7. Respond ONLY with a valid JSON object matching this exact schema (no markdown fences):
{
  "costBreakdown": [
    { "category": "Venue", "estimatedCost": number, "percentage": number, "tips": "string" }
  ],
  "totalEstimated": ${totalBudget},
  "suggestions": ["string"]
}`;

    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const models = getGeminiModels();

    let rawText = '';
    let modelUsed = '';
    let lastError = null;
    for (const modelName of models) {
      try {
        const interaction = await ai.interactions.create({
          model: modelName,
          input: prompt,
          system_instruction:
            'You are an expert Bangladeshi event budget planner. Always return strict, valid JSON only.',
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: BUDGET_RESPONSE_SCHEMA,
          },
          store: false,
        });
        rawText = (interaction.output_text || '').trim();
        modelUsed = modelName;
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        const status = err?.status;
        const msg = String(err?.message || '').toLowerCase();
        const isRetryableWithFallback =
          status === 404 ||
          status === 429 ||
          status === 503 ||
          msg.includes('404') ||
          msg.includes('not found') ||
          msg.includes('high demand') ||
          msg.includes('overloaded') ||
          msg.includes('unavailable');
        if (!isRetryableWithFallback) {
          throw err;
        }
      }
    }

    if (lastError) {
      throw lastError;
    }

    let parsed;
    try {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      parsed = JSON.parse(cleaned);
    } catch {
      return res.status(502).json({
        success: false,
        message: 'Gemini returned an unreadable response. Please retry generating your budget plan.',
      });
    }

    const { costBreakdown, totalEstimated } = normalizeBreakdown(parsed.costBreakdown, totalBudget);
    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions.map((s) => String(s).trim()).filter(Boolean)
      : parsed.suggestions
        ? [String(parsed.suggestions).trim()]
        : [];

    // Fetch matching approved organizers from MongoDB
    const cityFilter = city?.trim()
      ? { city: { $regex: city.trim(), $options: 'i' }, verificationStatus: 'approved' }
      : { verificationStatus: 'approved' };

    let organizers = await OrganizerProfile.find(cityFilter)
      .populate('categories', 'name')
      .limit(4)
      .lean();

    if (organizers.length === 0 && city?.trim()) {
      organizers = await OrganizerProfile.find({ verificationStatus: 'approved' })
        .populate('categories', 'name')
        .limit(4)
        .lean();
    }

    const matchingOrganizers = organizers.map((org) => ({
      id: org._id,
      name: org.businessName || 'Verified Organizer',
      specialty:
        org.categories?.map((c) => c.name).filter(Boolean).join(', ') || org.city || 'Event Management',
      city: org.city || '',
      rating: org.averageRating || 0,
    }));

    // Associate generated estimate with the linked plan's separate aiBudget field (never modifies actual expenses)
    let associatedPlanId = null;
    if (linkedPlan) {
      linkedPlan.aiBudget = {
        costBreakdown,
        totalEstimated,
        suggestions,
        matchingOrganizers,
        generatedAt: new Date(),
      };
      await linkedPlan.save();
      associatedPlanId = linkedPlan._id;
    }

    return res.json({
      success: true,
      message: `AI budget plan generated via Gemini (${modelUsed})`,
      data: {
        costBreakdown,
        totalEstimated,
        suggestions,
        matchingOrganizers,
        associatedPlanId,
        model: modelUsed,
      },
    });
  } catch (error) {
    const status = error?.status;
    const msg = String(error?.message || 'Failed to generate AI budget plan.');
    if (status === 401 || msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Gemini API key. Please update GEMINI_API_KEY in server/.env and retry.',
      });
    }
    if (status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('free tier is not available')) {
      return res.status(403).json({
        success: false,
        message:
          'Gemini API free tier is unavailable for this Google Cloud project (403 PERMISSION_DENIED). Enable billing at https://aistudio.google.com/billing or use a free-tier-enabled key in server/.env, then retry.',
      });
    }
    return res.status(502).json({
      success: false,
      message: `Gemini API failed: ${msg}. Please retry in a moment.`,
    });
  }
};
