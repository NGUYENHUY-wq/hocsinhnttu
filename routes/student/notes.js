const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Note, Course } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const notes = Note.getByUser(req.session.user.id);
  const courses = Course.getEnrolledCourses(req.session.user.id);
  res.render('student/notes', { notes, courses, title: 'Ghi chú' });
});

router.post('/add', requireAuth, (req, res) => {
  const { title, content, course_id } = req.body;
  Note.create(req.session.user.id, course_id || null, title || 'Ghi chú mới', content || '');
  req.session.flash = { type: 'success', message: 'Tạo ghi chú thành công!' };
  res.redirect('/student/notes');
});

router.post('/edit/:id', requireAuth, (req, res) => {
  const { title, content } = req.body;
  Note.update(req.params.id, title, content);
  req.session.flash = { type: 'success', message: 'Cập nhật ghi chú thành công!' };
  res.redirect('/student/notes');
});

router.post('/delete/:id', requireAuth, (req, res) => {
  Note.delete(req.params.id);
  req.session.flash = { type: 'success', message: 'Xóa ghi chú thành công!' };
  res.redirect('/student/notes');
});

module.exports = router;
