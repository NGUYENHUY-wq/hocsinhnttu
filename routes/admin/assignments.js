const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../../middleware/auth');
const { Assignment, Course } = require('../../models');

router.get('/', requireAdmin, (req, res) => {
  const courseId = req.query.course_id || 1;
  const courses = Course.getAll();
  const assignments = Assignment.getByCourseId(courseId);
  const selectedCourse = Course.getById(courseId);
  res.render('admin/assignments', { courses, assignments, selectedCourse, courseId, title: 'Quản lý bài tập', currentPage: 'assignments' });
});

router.post('/add', requireAdmin, (req, res) => {
  const { course_id, title, description, due_date } = req.body;
  Assignment.create(course_id, title, description, due_date);
  req.session.flash = { type: 'success', message: 'Thêm bài tập thành công.' };
  res.redirect('/admin/assignments?course_id=' + course_id);
});

router.post('/edit/:id', requireAdmin, (req, res) => {
  const { title, description, due_date } = req.body;
  Assignment.update(req.params.id, title, description, due_date);
  req.session.flash = { type: 'success', message: 'Cập nhật bài tập thành công.' };
  res.redirect('/admin/assignments?course_id=' + req.query.course_id);
});

router.post('/delete/:id', requireAdmin, (req, res) => {
  Assignment.delete(req.params.id);
  req.session.flash = { type: 'success', message: 'Xóa bài tập thành công.' };
  res.redirect('/admin/assignments?course_id=' + req.query.course_id);
});

module.exports = router;
