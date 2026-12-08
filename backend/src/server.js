require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const seedData = require('./seed');
const User = require('./models/User');
const Goal = require('./models/Goal');

// Routes
const authRoutes = require('./routes/authRoutes');
const deliveryHeadRoutes = require('./routes/deliveryHeadRoutes');
const mentorRoutes = require('./routes/mentorRoutes');
const studentRoutes = require('./routes/studentRoutes');
const grievanceRoutes = require('./routes/grievanceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');

const app = express();

// Middlewares
app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request Logger (Development)
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Base router for API endpoints
const apiRouter = express.Router();
apiRouter.use('/auth', authRoutes);
apiRouter.use('/delivery-head', deliveryHeadRoutes);
apiRouter.use('/placement-team', deliveryHeadRoutes);
apiRouter.use('/admin', deliveryHeadRoutes);
apiRouter.use('/mentor', mentorRoutes);
apiRouter.use('/student', studentRoutes);
apiRouter.use('/grievances', grievanceRoutes);
apiRouter.use('/bookings', bookingRoutes);
apiRouter.use('/notifications', notificationRoutes);
apiRouter.use('/superadmin', superAdminRoutes);

// Health check handler
const healthCheckHandler = (req, res) => {
  res.status(200).json({
    status: 'ONLINE',
    platform: 'TVS Motor - Training & Placement Hub',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
};

// Mount health checks
app.get('/health', healthCheckHandler);
app.get('/vt/health', healthCheckHandler);
app.get('/api/health', healthCheckHandler);
app.get('/vt/api/health', healthCheckHandler);

// Mount API routes under /vt, /vt/api, and /api
app.use('/vt/api', apiRouter);
app.use('/vt', apiRouter);
app.use('/api', apiRouter);

// Serve frontend static build if available
const path = require('path');
const fs = require('fs');
const frontendDist = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  console.log(`[Frontend] Serving static frontend build from ${frontendDist}`);
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.url.startsWith('/api') || req.url.startsWith('/vt')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Seed API trigger for easy reset
app.post(['/api/admin/reset-seed', '/vt/api/admin/reset-seed', '/vt/admin/reset-seed'], async (req, res) => {
  try {
    await seedData();
    res.status(200).json({ success: true, message: 'Database reset and re-seeded successfully with TVS Motor Training Hub sample data!' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to reset database', error: err.message });
  }
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[Global Error]', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

const PORT = process.env.PORT || 5003;

// Connect to DB and start server
const startServer = async () => {
  try {
    await connectDB();

    // Auto-seed if empty or if still holding legacy non-TVS data
    const tvsUsersCount = await User.countDocuments({ role: { $in: ['ADMIN', 'TRAINER'] } });
    if (tvsUsersCount === 0) {
      console.log('[Startup] No TVS Admin/Trainer users found. Auto-seeding TVS Training Hub data...');
      await seedData();
    } else {
      console.log(`[Startup] Found ${tvsUsersCount} TVS Admin/Trainer users in database.`);
    }

    app.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(`  TVS Motor Training & Placement Hub API Server`);
      console.log(`  Running on: http://localhost:${PORT}`);
      console.log(`  Health:     http://localhost:${PORT}/vt/health`);
      console.log(`====================================================`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

startServer();
