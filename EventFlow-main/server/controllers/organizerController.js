import OrganizerProfile from '../models/OrganizerProfile.js';
import Category from '../models/Category.js';
import User from '../models/User.js';

/**
 * @desc    Submit or re-submit an organizer application
 * @route   POST /api/organizers/apply
 * @access  Private (Protected)
 */
export const applyOrganizer = async (req, res) => {
  try {
    const {
      businessName,
      description,
      categories,
      address,
      city,
      location,
    } = req.body;

    // Validate required business information
    if (!businessName || !businessName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Business or organization name is required',
      });
    }

    if (!city || !city.trim()) {
      return res.status(400).json({
        success: false,
        message: 'City location is required',
      });
    }

    // Validate categories array if provided
    let categoryIds = [];
    if (categories && Array.isArray(categories)) {
      categoryIds = categories.filter((id) => Boolean(id));
    } else if (typeof categories === 'string' && categories.trim()) {
      categoryIds = [categories.trim()];
    }

    // Parse location coordinates if provided
    let parsedLocation = undefined;
    if (location && typeof location === 'object') {
      const lat = location.lat !== undefined && location.lat !== null && location.lat !== ''
        ? Number(location.lat)
        : undefined;
      const lng = location.lng !== undefined && location.lng !== null && location.lng !== ''
        ? Number(location.lng)
        : undefined;

      if (lat !== undefined && isNaN(lat)) {
        return res.status(400).json({
          success: false,
          message: 'Latitude must be a valid number',
        });
      }
      if (lng !== undefined && isNaN(lng)) {
        return res.status(400).json({
          success: false,
          message: 'Longitude must be a valid number',
        });
      }

      parsedLocation = { lat, lng };
    }

    // Check if user already has an organizer profile
    let organizer = await OrganizerProfile.findOne({ user: req.user._id });

    if (organizer) {
      if (organizer.verificationStatus === 'pending') {
        return res.status(400).json({
          success: false,
          message: 'You already have an organizer application currently pending admin review.',
          organizer,
        });
      }

      if (organizer.verificationStatus === 'approved') {
        return res.status(400).json({
          success: false,
          message: 'Your organizer account has already been approved.',
          organizer,
        });
      }

      // If rejected, allow re-submitting with revised information
      organizer.businessName = businessName.trim();
      organizer.description = description ? description.trim() : '';
      organizer.categories = categoryIds;
      organizer.address = address ? address.trim() : '';
      organizer.city = city.trim();
      if (parsedLocation) {
        organizer.location = parsedLocation;
      }
      organizer.verificationStatus = 'pending';
      organizer.rejectionReason = '';

      await organizer.save();
    } else {
      // Create new profile
      organizer = await OrganizerProfile.create({
        user: req.user._id,
        businessName: businessName.trim(),
        description: description ? description.trim() : '',
        categories: categoryIds,
        address: address ? address.trim() : '',
        city: city.trim(),
        location: parsedLocation,
        verificationStatus: 'pending',
      });
    }

    const populatedOrganizer = await OrganizerProfile.findById(organizer._id)
      .populate('user', 'name email phone avatar city')
      .populate('categories', 'name isActive');

    res.status(201).json({
      success: true,
      message: 'Organizer application submitted successfully. Awaiting administrative review.',
      organizer: populatedOrganizer,
    });
  } catch (error) {
    console.error('Apply organizer error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error submitting organizer application',
      error: error.message,
    });
  }
};

/**
 * @desc    Get the current logged-in user's organizer profile
 * @route   GET /api/organizers/me
 * @access  Private (Protected)
 */
export const getMyOrganizerProfile = async (req, res) => {
  try {
    const organizer = await OrganizerProfile.findOne({ user: req.user._id })
      .populate('user', 'name email phone avatar city')
      .populate('categories', 'name isActive');

    if (!organizer) {
      return res.status(200).json({
        success: true,
        organizer: null,
        message: 'No organizer profile found for this user',
      });
    }

    res.status(200).json({
      success: true,
      organizer,
    });
  } catch (error) {
    console.error('Get my organizer profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving organizer profile',
      error: error.message,
    });
  }
};

/**
 * Helper: Calculate Haversine distance in kilometers between two GPS coordinates
 */
export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * @desc    Module 2: Map-based search showing nearby organizers and distance
 * @route   GET /api/organizers/nearby
 * @access  Public
 */
export const getNearbyOrganizers = async (req, res) => {
  try {
    const {
      lat,
      lng,
      radius = 30, // Search radius in km (default 30km)
      keyword,
      minRating,
      city,
    } = req.query;

    const userLat = lat !== undefined && lat !== '' ? Number(lat) : 23.8103; // Default to Dhaka center
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : 90.4125;
    const maxRadius = Number(radius) || 30;

    if (isNaN(userLat) || isNaN(userLng)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid latitude or longitude coordinates',
      });
    }

    const query = {
      'location.lat': { $exists: true, $ne: null },
      'location.lng': { $exists: true, $ne: null },
    };

    if (keyword && keyword.trim()) {
      const term = keyword.trim();
      query.$or = [
        { businessName: new RegExp(term, 'i') },
        { description: new RegExp(term, 'i') },
        { address: new RegExp(term, 'i') },
        { city: new RegExp(term, 'i') },
      ];
    }

    if (city && city !== 'all' && city.trim()) {
      query.city = new RegExp(city.trim(), 'i');
    }

    if (minRating && Number(minRating) > 0) {
      query.averageRating = { $gte: Number(minRating) };
    }

    // Retrieve organizers with populated user
    const organizers = await OrganizerProfile.find(query)
      .populate('user', 'name email phone avatar')
      .populate('categories', 'name')
      .lean();

    // Map each organizer with distance, driving estimates, and direction markers
    const nearbyList = organizers
      .map((org) => {
        const orgLat = org.location?.lat;
        const orgLng = org.location?.lng;
        if (orgLat === undefined || orgLng === undefined || isNaN(orgLat) || isNaN(orgLng)) {
          return null;
        }

        const distKm = calculateDistanceKm(userLat, userLng, orgLat, orgLng);
        const roundedDist = Math.round(distKm * 10) / 10;

        // Estimated driving duration in minutes (avg 20 km/h urban traffic speed)
        const estDurationMins = Math.max(5, Math.round(distKm * 3.2));

        return {
          ...org,
          distance: roundedDist,
          estimatedDurationMins: estDurationMins,
        };
      })
      .filter((org) => org !== null && org.distance <= maxRadius)
      .sort((a, b) => a.distance - b.distance);

    return res.status(200).json({
      success: true,
      count: nearbyList.length,
      userLocation: { lat: userLat, lng: userLng },
      radius: maxRadius,
      organizers: nearbyList,
    });
  } catch (error) {
    console.error('Get nearby organizers error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve nearby organizers',
      error: error.message,
    });
  }
};

/**
 * @desc    Seed verified organizers with realistic coordinates across Dhaka & Bangladesh
 * @route   POST /api/organizers/seed
 * @access  Public
 */
export const seedNearbyOrganizers = async (req, res) => {
  try {
    const existingCount = await OrganizerProfile.countDocuments({
      'location.lat': { $exists: true, $ne: null },
    });

    if (existingCount >= 5 && req.query.force !== 'true') {
      return res.status(200).json({
        success: true,
        message: `Database already has ${existingCount} organizers with map coordinates. Use ?force=true to re-seed.`,
      });
    }

    const seedOrganizersData = [
      {
        email: 'bengal.events@eventflow.com',
        name: 'Kabir Chowdhury',
        businessName: 'Bengal Royal Events & Decor',
        description: 'Premier grand wedding and corporate gala organizers in Dhaka. Specializing in luxury floral staging, lighting, and VIP hospitality.',
        address: 'Road 11, Block D, Banani, Dhaka',
        city: 'Dhaka',
        location: { lat: 23.7925, lng: 90.4078 },
        averageRating: 4.9,
        reviewCount: 38,
        phone: '+880 1711-234567',
      },
      {
        email: 'glowup.parties@eventflow.com',
        name: 'Nabila Rahman',
        businessName: 'GlowUp Party Crafters',
        description: 'Vibrant youth birthday events, themed parties, neon lighting, and contemporary milestone celebrations.',
        address: 'Dhanmondi 27 (Old), Road 16, Dhaka',
        city: 'Dhaka',
        location: { lat: 23.7533, lng: 90.3769 },
        averageRating: 4.7,
        reviewCount: 42,
        phone: '+880 1819-345678',
      },
      {
        email: 'nexus.corporate@eventflow.com',
        name: 'Tanvir Hossain',
        businessName: 'Nexus Corporate Solutions',
        description: 'Turnkey executive business conferences, product launches, AGM meetings, and live streaming productions.',
        address: 'Plot 45, Kemal Ataturk Avenue, Banani, Dhaka',
        city: 'Dhaka',
        location: { lat: 23.7937, lng: 90.4066 },
        averageRating: 4.8,
        reviewCount: 29,
        phone: '+880 1912-456789',
      },
      {
        email: 'rangon.cultural@eventflow.com',
        name: 'Farhana Yasmin',
        businessName: 'Rangon Cultural Decorators',
        description: 'Authentic Bangladeshi Holud, Mehendi, Pahela Baishakh, and cultural festival styling with traditional handicrafts.',
        address: 'Sector 7, Sonargaon Janapath, Uttara, Dhaka',
        city: 'Dhaka',
        location: { lat: 23.8681, lng: 90.3986 },
        averageRating: 4.8,
        reviewCount: 31,
        phone: '+880 1613-567890',
      },
      {
        email: 'devcon.innovations@eventflow.com',
        name: 'Adnan Sami',
        businessName: 'DevCon Innovations BD',
        description: 'Tech hackathons, campus developer summits, demo days, startup pitch competitions, and high-speed AV networking.',
        address: 'Road 3, Mohakhali DOHS, Dhaka',
        city: 'Dhaka',
        location: { lat: 23.7776, lng: 90.3995 },
        averageRating: 4.6,
        reviewCount: 17,
        phone: '+880 1514-678901',
      },
      {
        email: 'mirpur.grand@eventflow.com',
        name: 'Rafiqul Islam',
        businessName: 'Grand Mirpur Celebrations',
        description: 'Spacious banquet venues, family get-togethers, catering management, and community celebrations in West Dhaka.',
        address: 'Section 10 Roundabout, Mirpur, Dhaka',
        city: 'Dhaka',
        location: { lat: 23.8069, lng: 90.3687 },
        averageRating: 4.5,
        reviewCount: 25,
        phone: '+880 1715-789012',
      },
      {
        email: 'puran.dhaka@eventflow.com',
        name: 'Ziauddin Ahmed',
        businessName: 'Puran Dhaka Heritage Events',
        description: 'Legendary Old Dhaka hospitality, authentic Kacchi Biryani feast catering, and historic heritage event setups.',
        address: 'Lalbagh Fort Road, Old Dhaka',
        city: 'Dhaka',
        location: { lat: 23.7196, lng: 90.3881 },
        averageRating: 4.8,
        reviewCount: 54,
        phone: '+880 1816-890123',
      },
      {
        email: 'bashundhara.venues@eventflow.com',
        name: 'Mahbubur Rahman',
        businessName: 'Bashundhara Grand Venues & Planners',
        description: 'Modern luxury conventions, outdoor garden receptions, and high-capacity exhibitions.',
        address: 'Block C, Bashundhara R/A, Dhaka',
        city: 'Dhaka',
        location: { lat: 23.8151, lng: 90.4255 },
        averageRating: 4.9,
        reviewCount: 63,
        phone: '+880 1917-901234',
      },
      {
        email: 'baybreeze.ctg@eventflow.com',
        name: 'Shahriar Khan',
        businessName: 'Bay Breeze Celebrations',
        description: 'Port city beach weddings, coastal corporate seminars, and open-air seaside celebrations in Chittagong.',
        address: 'Agrabad Commercial Area, Chittagong',
        city: 'Chittagong',
        location: { lat: 22.3259, lng: 91.8125 },
        averageRating: 4.7,
        reviewCount: 19,
        phone: '+880 1718-012345',
      },
    ];

    let createdCount = 0;
    for (const item of seedOrganizersData) {
      let user = await User.findOne({ email: item.email });
      if (!user) {
        user = await User.create({
          name: item.name,
          email: item.email,
          phone: item.phone,
          city: item.city,
          role: 'organizer',
          password: 'password123',
        });
      }

      let profile = await OrganizerProfile.findOne({ user: user._id });
      if (!profile) {
        await OrganizerProfile.create({
          user: user._id,
          businessName: item.businessName,
          description: item.description,
          address: item.address,
          city: item.city,
          location: item.location,
          averageRating: item.averageRating,
          reviewCount: item.reviewCount,
          verificationStatus: 'approved',
        });
        createdCount++;
      } else if (req.query.force === 'true') {
        profile.businessName = item.businessName;
        profile.description = item.description;
        profile.address = item.address;
        profile.city = item.city;
        profile.location = item.location;
        profile.averageRating = item.averageRating;
        profile.reviewCount = item.reviewCount;
        profile.verificationStatus = 'approved';
        await profile.save();
        createdCount++;
      }
    }

    return res.status(201).json({
      success: true,
      message: `Successfully seeded/updated ${createdCount} organizers with map coordinates!`,
      count: createdCount,
    });
  } catch (error) {
    console.error('Seed nearby organizers error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to seed nearby organizers',
      error: error.message,
    });
  }
};


