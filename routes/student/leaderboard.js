const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { User } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const leaderboard = User.getLeaderboard(20);
  const currentUser = User.findById(req.session.user.id);
  res.render('student/leaderboard', { leaderboard, currentUser, title: 'Bảng xếp hạng' });
});

module.exports = router;
