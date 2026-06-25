const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../../middleware/auth');
const { Course } = require('../../models');

router.get('/', requireAdmin, (req, res) => {
  const courses = Course.getAll();
  res.render('admin/courses', { courses, title: 'Quản lý khóa học', currentPage: 'courses' });
});

router.post('/add', requireAdmin, (req, res) => {
  const { name, description } = req.body;
  Course.create(name, description);
  req.session.flash = { type: 'success', message: 'Thêm khóa học thành công.' };
  res.redirect('/admin/courses');
});

router.post('/edit/:id', requireAdmin, (req, res) => {
  const { name, description } = req.body;
  Course.update(req.params.id, name, description);
  req.session.flash = { type: 'success', message: 'Cập nhật khóa học thành công.' };
  res.redirect('/admin/courses');
});

router.post('/delete/:id', requireAdmin, (req, res) => {
  Course.delete(req.params.id);
  req.session.flash = { type: 'success', message: 'Xóa khóa học thành công.' };
  res.redirect('/admin/courses');
});

module.exports = router;
