const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../../middleware/auth');
const { User, Course, Assignment, Submission } = require('../../models');

router.get('/', requireAdmin, (req, res) => {
  const stats = {
    students: User.count(),
    courses: Course.count(),
    assignments: Assignment.count(),
    submissionsToday: Submission.countToday()
  };
  res.render('admin/dashboard', { stats, title: 'Dashboard Admin', currentPage: 'dashboard' });
});

module.exports = router;
