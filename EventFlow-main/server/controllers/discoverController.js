import mongoose from 'mongoose';
import ServicePackage from '../models/ServicePackage.js';
import Package from '../models/Package.js';
import OrganizerProfile from '../models/OrganizerProfile.js';
import Category from '../models/Category.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatServicePackage = (pkg) => {
  const firstImage =
    Array.isArray(pkg.images) && pkg.images.length > 0 ? pkg.images[0] : null;
  const coverImage =
    firstImage?.url ||
    (firstImage?.filename ? `/uploads/${firstImage.filename}` : null);

  return {
    _id: pkg._id,
    name: pkg.name,
    description: pkg.description || '',
    price: pkg.price,
    capacity: pkg.capacity ?? null,
    inclusions: Array.isArray(pkg.inclusions) ? pkg.inclusions : [],
    setting: pkg.setting || 'both',
    coverImage,
    images: Array.isArray(pkg.images) ? pkg.images : [],
    youtubeVideos: Array.isArray(pkg.youtubeVideos) ? pkg.youtubeVideos : [],
    views: pkg.views ?? 0,
    isActive: Boolean(pkg.isActive),
    createdAt: pkg.createdAt,
    updatedAt: pkg.updatedAt,
    organizer: pkg.organizer
      ? {
          _id: pkg.organizer._id,
          businessName: pkg.organizer.businessName || '',
          city: pkg.organizer.city || '',
          address: pkg.organizer.address || '',
          location: pkg.organizer.location || null,
          averageRating: pkg.organizer.averageRating ?? 0,
          reviewCount: pkg.organizer.reviewCount ?? 0,
        }
      : null,
    category: pkg.category
      ? {
          _id: pkg.category._id,
          name: pkg.category.name || '',
          isActive: pkg.category.isActive,
        }
      : null,
  };
};

/**
 * @desc    Search and filter active service packages by keyword, category, budget, location, date, rating, and setting
 * @route   GET /api/discover
 * @access  Public
 */
export const searchPackages = async (req, res) => {
  try {
    const {
      q,
      search,
      keyword,
      eventType,
      category,
      minPrice,
      maxPrice,
      city,
      location,
      date,
      minRating,
      setting,
      indoorOutdoor,
      sortBy = 'newest',
      page = 1,
      limit = 9,
    } = req.query;

    const andConditions = [{ isActive: true }];

    // 1. Keyword search (Package Name, Description, Inclusions, Category Name, Organizer Business Name & City)
    const queryTerm = q || search || keyword;
    if (queryTerm && queryTerm.trim()) {
      const regex = new RegExp(escapeRegex(queryTerm.trim()), 'i');
      const [matchingCategories, matchingOrganizers] = await Promise.all([
        Category.find({ name: regex }).distinct('_id'),
        OrganizerProfile.find({
          $or: [{ businessName: regex }, { city: regex }],
        }).distinct('_id'),
      ]);

      const orConditions = [
        { name: regex },
        { description: regex },
        { inclusions: regex },
      ];
      if (matchingCategories.length > 0) {
        orConditions.push({ category: { $in: matchingCategories } });
      }
      if (matchingOrganizers.length > 0) {
        orConditions.push({ organizer: { $in: matchingOrganizers } });
      }
      andConditions.push({ $or: orConditions });
    }

    // 2. Category / Event Type filter
    if (category && category !== 'all') {
      if (mongoose.Types.ObjectId.isValid(category)) {
        andConditions.push({ category });
      } else {
        const catRegex = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
        const matchedCategories = await Category.find({ name: catRegex }).distinct('_id');
        andConditions.push({ category: { $in: matchedCategories } });
      }
    }

    if (eventType && eventType !== 'all') {
      if (mongoose.Types.ObjectId.isValid(eventType)) {
        andConditions.push({ category: eventType });
      } else {
        const typeRegex = new RegExp(`^${escapeRegex(eventType.trim())}$`, 'i');
        const matchedCategories = await Category.find({ name: typeRegex }).distinct('_id');
        andConditions.push({ category: { $in: matchedCategories } });
      }
    }

    // 3. Budget / Price Range filter
    const parsedMinPrice =
      minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const parsedMaxPrice =
      maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;

    if (parsedMinPrice !== null || parsedMaxPrice !== null) {
      const priceFilter = {};
      if (parsedMinPrice !== null && !isNaN(parsedMinPrice)) {
        priceFilter.$gte = parsedMinPrice;
      }
      if (parsedMaxPrice !== null && !isNaN(parsedMaxPrice)) {
        priceFilter.$lte = parsedMaxPrice;
      }
      if (Object.keys(priceFilter).length > 0) {
        andConditions.push({ price: priceFilter });
      }
    }

    // 4. Location / City filter (resolved from OrganizerProfile.city)
    const cityFilter = city || location;
    if (cityFilter && cityFilter !== 'all' && cityFilter.trim()) {
      const cityRegex = new RegExp(escapeRegex(cityFilter.trim()), 'i');
      const cityOrganizers = await OrganizerProfile.find({ city: cityRegex }).distinct('_id');
      andConditions.push({ organizer: { $in: cityOrganizers } });
    }

    // 5. Setting (indoor / outdoor / both) filter
    const settingFilter = String(setting || indoorOutdoor || '')
      .toLowerCase()
      .trim();
    if (settingFilter && settingFilter !== 'all') {
      if (['indoor', 'outdoor', 'both'].includes(settingFilter)) {
        andConditions.push({ setting: settingFilter });
      }
    }

    // 6. Rating filter (min organizer rating)
    if (minRating && Number(minRating) > 0) {
      const ratedOrganizers = await OrganizerProfile.find({
        averageRating: { $gte: Number(minRating) },
      }).distinct('_id');
      andConditions.push({ organizer: { $in: ratedOrganizers } });
    }

    // 7. Date filter (Checks organizer blockedDates availability)
    if (date) {
      const targetDate = new Date(date);
      if (!isNaN(targetDate.getTime())) {
        const startOfDay = new Date(targetDate);
        startOfDay.setUTCHours(0, 0, 0, 0);
        const endOfDay = new Date(targetDate);
        endOfDay.setUTCHours(23, 59, 59, 999);

        const blockedOrganizers = await OrganizerProfile.find({
          $or: [
            {
              blockedDates: {
                $elemMatch: {
                  date: { $gte: startOfDay, $lte: endOfDay },
                },
              },
            },
            {
              blockedDates: {
                $elemMatch: {
                  $gte: startOfDay,
                  $lte: endOfDay,
                },
              },
            },
          ],
        }).distinct('_id');

        if (blockedOrganizers.length > 0) {
          andConditions.push({ organizer: { $nin: blockedOrganizers } });
        }
      }
    }

    const filter =
      andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

    // Pagination
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 9));
    const skip = (pageNum - 1) * limitNum;

    let rawPackages = [];
    let totalCount = 0;

    if (sortBy === 'rating-desc') {
      const allMatched = await ServicePackage.find(filter)
        .populate('category', 'name isActive')
        .populate(
          'organizer',
          'businessName city address location averageRating reviewCount'
        )
        .sort({ createdAt: -1 })
        .lean();

      allMatched.sort((a, b) => {
        const ratingDiff =
          (b.organizer?.averageRating ?? 0) - (a.organizer?.averageRating ?? 0);
        if (ratingDiff !== 0) return ratingDiff;
        const reviewDiff =
          (b.organizer?.reviewCount ?? 0) - (a.organizer?.reviewCount ?? 0);
        if (reviewDiff !== 0) return reviewDiff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });

      totalCount = allMatched.length;
      rawPackages = allMatched.slice(skip, skip + limitNum);
    } else {
      let sortOptions = { createdAt: -1 };
      switch (sortBy) {
        case 'price-asc':
          sortOptions = { price: 1 };
          break;
        case 'price-desc':
          sortOptions = { price: -1 };
          break;
        case 'popular':
          sortOptions = { views: -1, createdAt: -1 };
          break;
        case 'newest':
        default:
          sortOptions = { createdAt: -1 };
          break;
      }

      [rawPackages, totalCount] = await Promise.all([
        ServicePackage.find(filter)
          .populate('category', 'name isActive')
          .populate(
            'organizer',
            'businessName city address location averageRating reviewCount'
          )
          .sort(sortOptions)
          .skip(skip)
          .limit(limitNum)
          .lean(),
        ServicePackage.countDocuments(filter),
      ]);
    }

    const packages = rawPackages.map(formatServicePackage);

    // Aggregate metadata dynamically from active ServicePackage documents
    const [priceStats, activeOrgIds, activeCatIds] = await Promise.all([
      ServicePackage.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            minPrice: { $min: '$price' },
            maxPrice: { $max: '$price' },
          },
        },
      ]),
      ServicePackage.distinct('organizer', { isActive: true }),
      ServicePackage.distinct('category', { isActive: true }),
    ]);

    const [distinctCities, activeCategories] = await Promise.all([
      activeOrgIds.length > 0
        ? OrganizerProfile.distinct('city', { _id: { $in: activeOrgIds } })
        : Promise.resolve([]),
      activeCatIds.length > 0
        ? Category.find({ _id: { $in: activeCatIds }, isActive: { $ne: false } })
            .select('name')
            .sort({ name: 1 })
            .lean()
        : Promise.resolve([]),
    ]);

    const metadata = {
      minSystemPrice: priceStats[0]?.minPrice ?? 0,
      maxSystemPrice: priceStats[0]?.maxPrice ?? 0,
      cities: distinctCities.filter(Boolean).sort(),
      eventTypes: activeCategories.map((c) => c.name).filter(Boolean),
      categories: activeCategories,
    };

    return res.status(200).json({
      success: true,
      count: packages.length,
      total: totalCount,
      page: pageNum,
      pages: Math.ceil(totalCount / limitNum) || 1,
      metadata,
      packages,
    });
  } catch (error) {
    console.error('Search packages error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to search packages',
      error: error.message,
    });
  }
};

/**
 * @desc    Get single active service package by ID
 * @route   GET /api/discover/:id
 * @access  Public
 */
export const getPackageById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid package ID format',
      });
    }

    const pkg = await ServicePackage.findOne({ _id: id, isActive: true })
      .populate('category', 'name isActive')
      .populate(
        'organizer',
        'businessName city address location blockedDates averageRating reviewCount'
      )
      .lean();

    if (!pkg) {
      return res.status(404).json({
        success: false,
        message: 'Package not found',
      });
    }

    return res.status(200).json({
      success: true,
      package: formatServicePackage(pkg),
    });
  } catch (error) {
    console.error('Get package by id error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get package details',
      error: error.message,
    });
  }
};

/**
 * @desc    Create a new package (legacy discover endpoint)
 * @route   POST /api/discover
 * @access  Public / Protected
 */
export const createPackage = async (req, res) => {
  try {
    const {
      name,
      description,
      eventType,
      category,
      price,
      capacity,
      inclusions,
      indoorOutdoor,
      photos,
      youtubeVideoUrl,
      city,
      address,
      location,
      organizerName,
    } = req.body;

    if (!name || !description || !eventType || price === undefined || !city) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, description, eventType, price, and city',
      });
    }

    const newPackage = await Package.create({
      name: name.trim(),
      description: description.trim(),
      eventType: eventType.trim(),
      category: category || null,
      price: Number(price),
      capacity: Number(capacity) || 100,
      inclusions: Array.isArray(inclusions) ? inclusions : (inclusions ? [inclusions] : []),
      indoorOutdoor: indoorOutdoor || 'indoor',
      photos: Array.isArray(photos) ? photos : [],
      youtubeVideoUrl: youtubeVideoUrl || '',
      city: city.trim(),
      address: address ? address.trim() : '',
      location: location || { lat: 23.8103, lng: 90.4125 },
      organizer: req.user?.organizerProfile || null,
      organizerName: organizerName || req.user?.name || 'EventFlow Verified Organizer',
    });

    return res.status(201).json({
      success: true,
      message: 'Package created successfully',
      package: newPackage,
    });
  } catch (error) {
    console.error('Create package error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create package',
      error: error.message,
    });
  }
};

/**
 * @desc    Seed initial high-quality packages if database is empty or on manual trigger
 * @route   POST /api/discover/seed
 * @access  Public
 */
export const seedSamplePackages = async (req, res) => {
  try {
    const count = await Package.countDocuments();
    if (count > 0 && req.query.force !== 'true') {
      return res.status(200).json({
        success: true,
        message: `Database already has ${count} packages. Use ?force=true to re-seed.`,
      });
    }

    if (req.query.force === 'true') {
      await Package.deleteMany({});
    }

    const samplePackages = [
      {
        name: 'Royal Heritage Grand Wedding',
        description: 'Comprehensive luxury wedding celebration package featuring bespoke floral arch, royal stage setup, chandelier ambient lighting, sound engineering, and gourmet catering management.',
        eventType: 'Wedding',
        price: 185000,
        capacity: 450,
        inclusions: [
          'Grand Royal Stage & Floral Backdrop',
          'Premium Sound & DJ Acoustics',
          'Cinematic 4K 3-Camera Videography',
          'Bridal Lounge Setup & VIP Seating',
          'Custom Entrance Walkway & LED Matrix',
        ],
        indoorOutdoor: 'indoor',
        photos: [
          'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80',
        ],
        youtubeVideoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        city: 'Dhaka',
        address: 'Gulshan 2, Dhaka 1212',
        location: { lat: 23.7925, lng: 90.4078 },
        organizerName: 'Bengal Royal Events & Decor',
        rating: 4.9,
        reviewCount: 38,
        featured: true,
      },
      {
        name: 'Corporate Annual Gala & Awards Night',
        description: 'Turnkey executive conference and corporate dinner package with high-lumen laser projectors, corporate branding, keynote staging, simultaneous live streaming, and high-end audio.',
        eventType: 'Corporate',
        price: 120000,
        capacity: 300,
        inclusions: [
          'Keynote Speaker Stage & 30ft LED Wall',
          'Digital Registration Pods & QR Check-in',
          'Wireless Lavalier & Podium Microphones',
          'Executive Banquet Seating Arrangement',
          'Full-event Recording & Live Broadcast',
        ],
        indoorOutdoor: 'indoor',
        photos: [
          'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=800&q=80',
        ],
        city: 'Dhaka',
        address: 'Banani C/A, Dhaka',
        location: { lat: 23.7937, lng: 90.4066 },
        organizerName: 'Nexus Corporate Solutions',
        rating: 4.8,
        reviewCount: 29,
        featured: true,
      },
      {
        name: 'Sunset Oceanfront Beach Wedding',
        description: 'Exquisite open-air coastal wedding setup with seaside floral gazebo, rustic wooden chairs, fairy light canopy, live acoustic band stage, and beach fireworks coordination.',
        eventType: 'Wedding',
        price: 155000,
        capacity: 250,
        inclusions: [
          'Seaside Floral Gazebo & Aisle Styling',
          'Warm Fairy Light & Lantern Canopy',
          'Outdoor Weather-proof Sound Rig',
          'Beachside Cocktail Bar Setup',
          'Drone Aerial Photography & Video',
        ],
        indoorOutdoor: 'outdoor',
        photos: [
          'https://images.unsplash.com/photo-1544077960-604201fe74bc?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=800&q=80',
        ],
        city: 'Chittagong',
        address: 'Patenga Coastal Highway, Chittagong',
        location: { lat: 22.2359, lng: 91.7925 },
        organizerName: 'Bay Breeze Celebrations',
        rating: 4.7,
        reviewCount: 19,
        featured: true,
      },
      {
        name: 'Vibrant Neon Rooftop Birthday Bash',
        description: 'High-energy celebration setup with customized neon signage, geometric photo-booth, DJ sound system, smoke machine, balloon garland, and customized birthday cake pedestal.',
        eventType: 'Birthday',
        price: 35000,
        capacity: 80,
        inclusions: [
          'Customized LED Neon Name Sign',
          'Organic Balloon Arch & Backdrop',
          'Pioneer DJ Console & Club Sound',
          'Smoke Effects & Strobe Party Lighting',
          'Instant Polaroid Guestbook Booth',
        ],
        indoorOutdoor: 'both',
        photos: [
          'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=800&q=80',
        ],
        city: 'Dhaka',
        address: 'Dhanmondi 27, Dhaka',
        location: { lat: 23.7533, lng: 90.3769 },
        organizerName: 'GlowUp Party Crafters',
        rating: 4.6,
        reviewCount: 42,
        featured: false,
      },
      {
        name: 'Tea Garden Serenade Retreat & Concert',
        description: 'Serene outdoor acoustic music festival and corporate retreat nestled in the hills of Sylhet. Includes eco-friendly bamboo pavilions, campfire circles, and acoustic PA system.',
        eventType: 'Concert',
        price: 88000,
        capacity: 200,
        inclusions: [
          'Eco-friendly Bamboo Acoustic Stage',
          'Bose L1 Pro Portable Sound Architecture',
          'Campfire Seating with Jute Rugs & Bean Bags',
          'Solar-powered String Lighting',
          'Barbecue Grilling Station Coordination',
        ],
        indoorOutdoor: 'outdoor',
        photos: [
          'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?auto=format&fit=crop&w=800&q=80',
        ],
        city: 'Sylhet',
        address: 'Malnicherra Tea Estate, Sylhet',
        location: { lat: 24.9182, lng: 91.8744 },
        organizerName: 'Surma Echo Events',
        rating: 4.8,
        reviewCount: 15,
        featured: false,
      },
      {
        name: 'Intimate Holud & Mehendi Night',
        description: 'Traditional yet contemporary Gaye Holud setup packed with vibrant marigold decor, brass thalis, Dholak percussionists, colorful cushions, and traditional rickshaw photo-booth.',
        eventType: 'Wedding',
        price: 65000,
        capacity: 150,
        inclusions: [
          'Fresh Marigold Floral Drapes & Stage',
          'Hand-painted Rickshaw Photo Backdrop',
          'Low Diwan Seating with Festive Cushions',
          'Professional Dhol Players for 3 Hours',
          'Mehendi Artist Coordination Station',
        ],
        indoorOutdoor: 'indoor',
        photos: [
          'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80',
        ],
        city: 'Dhaka',
        address: 'Uttara Sector 7, Dhaka',
        location: { lat: 23.8681, lng: 90.3986 },
        organizerName: 'Rangon Cultural Decorators',
        rating: 4.7,
        reviewCount: 31,
        featured: false,
      },
      {
        name: 'Tech Meetup & Hackathon Sprint',
        description: 'Fast-paced developer event setup with high-speed mesh Wi-Fi, dual display presentation stands, breakout brainstorm whiteboards, and continuous coffee/snack bar.',
        eventType: 'Corporate',
        price: 45000,
        capacity: 120,
        inclusions: [
          'Dual 75" 4K Mobile Presentation Screens',
          'High-density Gigabit Wi-Fi Routing',
          'Modular Hackathon Pods with Power Strips',
          'Ergonomic Task Seating & Bean Bags',
          'Live Demo Day AV & Livestreaming',
        ],
        indoorOutdoor: 'indoor',
        photos: [
          'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80',
        ],
        city: 'Dhaka',
        address: 'Mohakhali DOHS, Dhaka',
        location: { lat: 23.7776, lng: 90.3995 },
        organizerName: 'DevCon Innovations BD',
        rating: 4.5,
        reviewCount: 17,
        featured: false,
      },
      {
        name: 'Little Prince/Princess 1st Birthday Wonderland',
        description: 'Whimsical pastel fairytale celebration with custom 3D character cutouts, castle backdrop, cotton candy machine, balloon tunnel, and kid-safe soft play area.',
        eventType: 'Birthday',
        price: 28000,
        capacity: 60,
        inclusions: [
          '3D Fairytale Castle Backdrop with Name',
          'Pastel Balloon Garland Arch (15 ft)',
          'Electric Cotton Candy & Popcorn Stalls',
          'Kids Soft Play Corner & Mini Ball Pit',
          'Candid Toddler & Family Photography',
        ],
        indoorOutdoor: 'indoor',
        photos: [
          'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=800&q=80',
        ],
        city: 'Chittagong',
        address: 'Nasirabad, Chittagong',
        location: { lat: 22.3619, lng: 91.8213 },
        organizerName: 'Wonderland Kids Celebrations',
        rating: 4.9,
        reviewCount: 22,
        featured: false,
      },
    ];

    const inserted = await Package.insertMany(samplePackages);

    return res.status(201).json({
      success: true,
      message: `Successfully seeded ${inserted.length} sample packages!`,
      count: inserted.length,
      packages: inserted,
    });
  } catch (error) {
    console.error('Seed packages error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to seed packages',
      error: error.message,
    });
  }
};
