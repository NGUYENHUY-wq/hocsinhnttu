const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Course, Transaction, User } = require('../../models');

router.get('/checkout/:courseId', requireAuth, (req, res) => {
  const course = Course.getById(req.params.courseId);
  if (!course) return res.redirect('/student/dashboard');
  if (course.price === 0 || Course.isEnrolled(req.session.user.id, course.id)) {
    return res.redirect('/student/courses/' + course.id);
  }
  res.render('student/checkout', { course, title: 'Thanh toán khóa học' });
});

router.post('/confirm', requireAuth, (req, res) => {
  const { course_id, amount } = req.body;
  const course = Course.getById(course_id);
  
  if (!course || Course.isEnrolled(req.session.user.id, course.id)) {
    return res.redirect('/student/dashboard');
  }

  // 1. Create Transaction
  Transaction.create(req.session.user.id, course_id, amount, 'mock_qr');
  
  // 2. Enroll Student
  Course.enroll(req.session.user.id, course_id);
  
  // 3. Gamification: Add XP for purchasing course
  User.addXp(req.session.user.id, 50);

  req.session.flash = { type: 'success', message: 'Thanh toán thành công! Bạn đã được ghi danh vào khóa học.' };
  res.redirect('/student/courses/' + course_id);
});

module.exports = router;
