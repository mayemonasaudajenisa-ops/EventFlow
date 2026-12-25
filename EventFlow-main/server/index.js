import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import passport from 'passport';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import './config/passport.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import organizerRoutes from './routes/organizerRoutes.js';
import { seedNearbyOrganizers } from './controllers/organizerController.js';
import packageRoutes from './routes/packageRoutes.js';
import discoverRoutes from './routes/discoverRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import { seedReviews } from './controllers/reviewController.js';
import Package from './models/Package.js';
import calendarRoutes from './routes/calendarRoutes.js';
import plannerRoutes from './routes/plannerRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import guestRoutes from './routes/guestRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import venueRoutes from './routes/venueRoutes.js';
import actionRoutes from './routes/actionRoutes.js';
import ChatRoom from './models/ChatRoom.js';
import ChatMessage from './models/ChatMessage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;

// ── Socket.io Setup ──────────────────────────────────────────────────────────
const allowedOrigins = [
  ...new Set(
    ['http://localhost:5173', 'http://localhost:5174', process.env.CLIENT_URL].filter(Boolean)
  ),
];

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
app.set('io', io);

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Register user personal room for real-time unread notifications
  socket.on('register_user', (userId) => {
    if (!userId) return;
    socket.join(`user:${userId}`);
  });

  // Join a chat room
  socket.on('join_room', (roomId) => {
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room ${roomId}`);
  });

  // Send a message — saves to DB then broadcasts to room & notifies other participants
  socket.on('send_message', async ({ roomId, senderId, text, imageUrl }) => {
    try {
      const message = await ChatMessage.create({
        room: roomId,
        sender: senderId,
        text,
        imageUrl,
        readBy: senderId ? [senderId] : [],
      });
      const populated = await message.populate('sender', 'name avatar email');
      io.to(roomId).emit('receive_message', populated);

      const room = await ChatRoom.findByIdAndUpdate(
        roomId,
        { updatedAt: new Date() },
        { new: true }
      );
      if (room?.participants?.length) {
        const others = room.participants.filter((p) => String(p) !== String(senderId));
        for (const participantId of others) {
          io.to(`user:${participantId}`).emit('new_message_notification', {
            roomId: String(roomId),
            messageId: String(populated._id),
            sender: populated.sender,
            text: populated.text,
            imageUrl: populated.imageUrl,
            createdAt: populated.createdAt,
          });
        }
      }
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  });

  // Typing indicator
  socket.on('typing', ({ roomId, userId, isTyping }) => {
    socket.to(roomId).emit('user_typing', { userId, isTyping });
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(passport.initialize());

// Static invoice PDFs
app.use('/invoices', express.static(path.join(__dirname, 'invoices')));

// Serve uploaded static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Independent one-click email approval routes (GET /action, POST /action)
app.use('/', actionRoutes);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/organizers', organizerRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/discover', discoverRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/planner', plannerRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/guests', guestRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/venues', venueRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'Welcome to EventFlow API' });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Optional MongoDB Connection helper
const connectDB = async () => {
  const mongoURI = process.env.MONGO_URI;
  if (!mongoURI) {
    console.log('MongoDB URI not provided in environment. Skipping database connection.');
    return;
  }
  try {
    await mongoose.connect(mongoURI);
    console.log('MongoDB connected successfully');

    // Auto-seed initial packages if collection is empty
    const count = await Package.countDocuments();
    if (count === 0) {
      console.log('Seeding initial event packages for discovery...');
      const seedData = [
        {
          name: 'Royal Heritage Grand Wedding',
          description: 'Comprehensive luxury wedding celebration package featuring bespoke floral arch, royal stage setup, chandelier ambient lighting, sound engineering, and gourmet catering management.',
          eventType: 'Wedding',
          price: 185000,
          capacity: 450,
          inclusions: ['Grand Royal Stage & Floral Backdrop', 'Premium Sound & DJ Acoustics', 'Cinematic 4K 3-Camera Videography', 'Bridal Lounge Setup & VIP Seating', 'Custom Entrance Walkway & LED Matrix'],
          indoorOutdoor: 'indoor',
          photos: ['https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80'],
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
          inclusions: ['Keynote Speaker Stage & 30ft LED Wall', 'Digital Registration Pods & QR Check-in', 'Wireless Lavalier & Podium Microphones', 'Executive Banquet Seating Arrangement', 'Full-event Recording & Live Broadcast'],
          indoorOutdoor: 'indoor',
          photos: ['https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=800&q=80'],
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
          inclusions: ['Seaside Floral Gazebo & Aisle Styling', 'Warm Fairy Light & Lantern Canopy', 'Outdoor Weather-proof Sound Rig', 'Beachside Cocktail Bar Setup', 'Drone Aerial Photography & Video'],
          indoorOutdoor: 'outdoor',
          photos: ['https://images.unsplash.com/photo-1544077960-604201fe74bc?auto=format&fit=crop&w=800&q=80'],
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
          inclusions: ['Customized LED Neon Name Sign', 'Organic Balloon Arch & Backdrop', 'Pioneer DJ Console & Club Sound', 'Smoke Effects & Strobe Party Lighting', 'Instant Polaroid Guestbook Booth'],
          indoorOutdoor: 'both',
          photos: ['https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=800&q=80'],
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
          inclusions: ['Eco-friendly Bamboo Acoustic Stage', 'Bose L1 Pro Portable Sound Architecture', 'Campfire Seating with Jute Rugs & Bean Bags', 'Solar-powered String Lighting', 'Barbecue Grilling Station Coordination'],
          indoorOutdoor: 'outdoor',
          photos: ['https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80'],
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
          inclusions: ['Fresh Marigold Floral Drapes & Stage', 'Hand-painted Rickshaw Photo Backdrop', 'Low Diwan Seating with Festive Cushions', 'Professional Dhol Players for 3 Hours', 'Mehendi Artist Coordination Station'],
          indoorOutdoor: 'indoor',
          photos: ['https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80'],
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
          inclusions: ['Dual 75" 4K Mobile Presentation Screens', 'High-density Gigabit Wi-Fi Routing', 'Modular Hackathon Pods with Power Strips', 'Ergonomic Task Seating & Bean Bags', 'Live Demo Day AV & Livestreaming'],
          indoorOutdoor: 'indoor',
          photos: ['https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=800&q=80'],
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
          inclusions: ['3D Fairytale Castle Backdrop with Name', 'Pastel Balloon Garland Arch (15 ft)', 'Electric Cotton Candy & Popcorn Stalls', 'Kids Soft Play Corner & Mini Ball Pit', 'Candid Toddler & Family Photography'],
          indoorOutdoor: 'indoor',
          photos: ['https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=800&q=80'],
          city: 'Chittagong',
          address: 'Nasirabad, Chittagong',
          location: { lat: 22.3619, lng: 91.8213 },
          organizerName: 'Wonderland Kids Celebrations',
          rating: 4.9,
          reviewCount: 22,
          featured: false,
        },
      ];
      await Package.insertMany(seedData);
      console.log(`Seeded ${seedData.length} initial event packages.`);
    }

    // Auto-seed initial verified organizers with coordinates for map search
    try {
      await seedNearbyOrganizers({ query: {} }, { status: () => ({ json: () => {} }) });
      console.log('Verified nearby organizers verified/seeded successfully.');
    } catch (seedErr) {
      console.error('Organizer seed warning:', seedErr.message);
    }

    // Auto-seed initial verified reviews for packages
    try {
      await seedReviews({ query: {} }, { status: () => ({ json: () => {} }) });
      console.log('Verified reviews verified/seeded successfully.');
    } catch (revErr) {
      console.error('Review seed warning:', revErr.message);
    }
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
  }
};

// Start Server
httpServer.listen(PORT, async () => {
  await connectDB();
  console.log(`Server is running on http://localhost:${PORT}`);
});
