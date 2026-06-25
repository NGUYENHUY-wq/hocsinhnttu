const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Notification } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const notifications = Notification.getByUser(req.session.user.id);
  res.render('student/notifications', { notifications, title: 'Thông báo' });
});

router.post('/read/:id', requireAuth, (req, res) => {
  Notification.markAsRead(req.params.id);
  res.redirect('/student/notifications');
});

router.post('/read-all', requireAuth, (req, res) => {
  Notification.markAllRead(req.session.user.id);
  req.session.flash = { type: 'success', message: 'Đã đánh dấu tất cả là đã đọc.' };
  res.redirect('/student/notifications');
});

module.exports = router;
