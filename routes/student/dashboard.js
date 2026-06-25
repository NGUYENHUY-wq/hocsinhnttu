const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Course, Assignment, User, Badge, Quiz } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  const allCourses = Course.getAll();
  const enrolledCourses = Course.getEnrolledCourses(userId);

  // Add progress to each enrolled course
  enrolledCourses.forEach(c => {
    c.progress = Course.getProgress(userId, c.id);
    c.enrollCount = Course.getEnrollmentCount(c.id);
  });

  // Upcoming deadlines
  const upcomingDeadlines = Assignment.getUpcoming(userId, 5);

  // User stats
  const userFull = User.findById(userId);
  const badges = Badge.getUserBadges(userId);
  const leaderboard = User.getLeaderboard(5);

  // Enrolled course IDs for the "all courses" section
  const enrolledIds = enrolledCourses.map(c => c.id);

  res.render('student/dashboard', {
    allCourses, enrolledCourses, enrolledIds,
    upcomingDeadlines, userFull, badges, leaderboard,
    title: 'Dashboard'
  });
});

router.post('/enroll/:id', requireAuth, (req, res) => {
  Course.enroll(req.session.user.id, req.params.id);
  User.addXp(req.session.user.id, 10);
  Badge.checkAndAward(req.session.user.id);
  req.session.flash = { type: 'success', message: 'Đăng ký khóa học thành công! +10 XP' };
  res.redirect('/student/dashboard');
});

router.post('/unenroll/:id', requireAuth, (req, res) => {
  Course.unenroll(req.session.user.id, req.params.id);
  req.session.flash = { type: 'info', message: 'Hủy đăng ký thành công.' };
  res.redirect('/student/dashboard');
});

module.exports = router;
