import axios from 'axios';
import * as cheerio from 'cheerio';
import Venue from '../models/Venue.js';

const TARGET_URL = 'https://dialdao.com/dhaka/wedding-venue';
const BASE_URL = 'https://dialdao.com';

/**
 * Scrapes wedding venue listings from the single Dialdao Dhaka wedding-venue page
 * and upserts them into MongoDB by sourceUrl.
 *
 * @returns {Promise<{ found: number, added: number, updated: number }>}
 */
export const scrapeDialdaoVenues = async () => {
  let found = 0;
  let added = 0;
  let updated = 0;

  try {
    const response = await axios.get(TARGET_URL, {
      headers: {
        'User-Agent': 'EventFlowStudentProject (university course project)',
      },
      timeout: 15000, // 15 second timeout
    });

    const $ = cheerio.load(response.data);

    // Each venue card on the listing page is wrapped in an <article> element
    const articles = $('article').toArray();

    for (const el of articles) {
      try {
        const card = $(el);

        // Select the first <a> inside an <h3> (cards have both mobile and desktop <h3>s; .first() grabs the venue title link)
        const titleLink = card.find('h3 a').first();
        if (!titleLink.length) {
          continue; // Skip any article that has no "h3 a"
        }

        const name = titleLink.text().trim();
        const href = titleLink.attr('href')?.trim();
        if (!name || !href) {
          continue;
        }

        const sourceUrl = href.startsWith('http')
          ? href
          : `${BASE_URL}${href.startsWith('/') ? '' : '/'}${href}`;

        // Select the <span> immediately following the location pin <svg> icon (adjacent sibling)
        const address = card.find('svg + span').first().text().trim();

        // Extract the neighborhood/area before the first comma (e.g. "DOHS Bypass" from "DOHS Bypass, Dhaka 1206, Bangladesh")
        const area = address ? address.split(',')[0].trim() : '';

        // Select the <img> inside the .business-avatar container and store only its src URL
        const imageUrl = card.find('.business-avatar img').first().attr('src')?.trim() || '';

        found += 1;

        const result = await Venue.updateOne(
          { sourceUrl },
          {
            $set: {
              name,
              address,
              area,
              imageUrl,
              sourceUrl,
              sourceName: 'Dialdao',
              lastScrapedAt: new Date(),
            },
          },
          { upsert: true }
        );

        if (result.upsertedCount > 0 || result.upsertedId) {
          added += 1;
        } else if (result.matchedCount > 0) {
          updated += 1;
        }
      } catch (cardErr) {
        console.error('Error parsing/saving venue card:', cardErr.message);
      }
    }
  } catch (err) {
    console.error('Venue scraper failed:', err.message);
  }

  return { found, added, updated };
};

export default scrapeDialdaoVenues;

