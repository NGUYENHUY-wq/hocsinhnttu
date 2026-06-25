require('dotenv').config();
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const { setUserLocals } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure upload directories
['uploads/materials', 'uploads/submissions', 'uploads/avatars', 'uploads/library'].forEach(dir => {
  const fullPath = path.join(__dirname, dir);
  if (!fs.existsSync(fullPath)) fs.mkdirSync(fullPath, { recursive: true });
});

// Security
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// View Engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Body Parsers
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Static Files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Session
app.use(session({
  secret: process.env.SESSION_SECRET || 'student-portal-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// Global middleware
app.use(setUserLocals);

// Inject notification count for all views
app.use((req, res, next) => {
  if (req.session && req.session.user) {
    try {
      const { Notification, User } = require('./models');
      res.locals.notifCount = Notification.getUnreadCount(req.session.user.id);
      // Update streak on each request
      User.updateStreak(req.session.user.id);
    } catch (e) {
      res.locals.notifCount = 0;
    }
  } else {
    res.locals.notifCount = 0;
  }
  next();
});

// ══════════════════════════════════════════════
// AUTH ROUTES
// ══════════════════════════════════════════════
app.use('/auth', require('./routes/auth'));

// ══════════════════════════════════════════════
// SHARED ROUTES
// ══════════════════════════════════════════════
app.use('/library', require('./routes/library'));

// ══════════════════════════════════════════════
// STUDENT ROUTES
// ══════════════════════════════════════════════
app.use('/student/dashboard', require('./routes/student/dashboard'));
app.use('/student/courses', require('./routes/student/courses'));
app.use('/student/quizzes', require('./routes/student/quizzes'));
app.use('/student/notifications', require('./routes/student/notifications'));
app.use('/student/forum', require('./routes/student/forum'));
app.use('/student/notes', require('./routes/student/notes'));
app.use('/student/gradebook', require('./routes/student/gradebook'));
app.use('/student/calendar', require('./routes/student/calendar'));
app.use('/student/leaderboard', require('./routes/student/leaderboard'));
app.use('/student/profile', require('./routes/student/profile'));
app.use('/student/payment', require('./routes/student/payment'));
app.use('/student/study-plan', require('./routes/student/study-plan'));

// ══════════════════════════════════════════════
// INSTRUCTOR ROUTES
// ══════════════════════════════════════════════
app.use('/instructor/dashboard', require('./routes/instructor/dashboard'));

// ══════════════════════════════════════════════
// ADMIN ROUTES
// ══════════════════════════════════════════════
app.use('/admin/dashboard', require('./routes/admin/dashboard'));
app.use('/admin/courses', require('./routes/admin/courses'));
app.use('/admin/assignments', require('./routes/admin/assignments'));
app.use('/admin/users', require('./routes/admin/users'));
app.use('/admin/submissions', require('./routes/admin/submissions'));
app.use('/admin/quizzes', require('./routes/admin/quizzes'));

// Home redirect
app.get('/', (req, res) => {
  if (req.session.user) {
    if (req.session.user.role === 'admin') return res.redirect('/admin/dashboard');
    else return res.redirect('/student/dashboard');
  }
  res.redirect('/auth/login');
});

// 404
app.use((req, res) => {
  res.status(404).render('login', {
    title: '404 - Không tìm thấy',
    error: 'Trang bạn tìm kiếm không tồn tại.',
    success: null
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).render('login', {
    title: 'Lỗi Server',
    error: 'Đã xảy ra lỗi phía server. Vui lòng thử lại sau.',
    success: null
  });
});

// ══════════════════════════════════════════════
// START SERVER
// ══════════════════════════════════════════════
const { initDatabase } = require('./database');

async function startServer() {
  try {
    await initDatabase();
    console.log('💾 Database initialized successfully.');

    app.listen(PORT, () => {
      console.log('');
      console.log('╔══════════════════════════════════════════════════════╗');
      console.log('║     🎓 Student Learning Portal v2.0                 ║');
      console.log('╠══════════════════════════════════════════════════════╣');
      console.log(`║  🌐 Server: http://localhost:${PORT}                     ║`);
      console.log('║  ✨ Features: Quiz, Forum, Badges, Notes, Calendar  ║');
      console.log('╠══════════════════════════════════════════════════════╣');
      console.log('║  🔑 Admin:   admin / admin123                       ║');
      console.log('║  🔑 Student: student1 / student123                  ║');
      console.log('╚══════════════════════════════════════════════════════╝');
      console.log('');
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
module.exports = app;
