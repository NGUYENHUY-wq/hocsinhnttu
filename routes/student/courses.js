const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { requireAuth } = require('../../middleware/auth');
const { Course, Assignment, Submission } = require('../../models');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (req.originalUrl.includes('materials')) cb(null, path.join(__dirname, '..', '..', 'uploads', 'materials'));
    else cb(null, path.join(__dirname, '..', '..', 'uploads', 'submissions'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

router.get('/:id', requireAuth, (req, res) => {
  const courseId = req.params.id;
  const course = Course.getById(courseId);
  if (!course) return res.redirect('/student/dashboard');

  const assignments = Assignment.getByCourseId(courseId);
  const submissions = {};
  assignments.forEach(a => {
    submissions[a.id] = Submission.getByUserAndAssignment(req.session.user.id, a.id);
  });
  
  const materials = Course.getMaterials(courseId);
  const isEnrolled = Course.isEnrolled(req.session.user.id, courseId);

  res.render('student/course', { course, assignments, submissions, materials, isEnrolled, title: course.name });
});

router.post('/:id/materials/upload', requireAuth, upload.single('material'), (req, res) => {
  if (req.file) {
    Course.addMaterial(req.params.id, req.file.filename, req.file.originalname, req.session.user.id);
    req.session.flash = { type: 'success', message: 'Tải tài liệu thành công.' };
  } else {
    req.session.flash = { type: 'danger', message: 'Lỗi tải tài liệu.' };
  }
  res.redirect('/student/courses/' + req.params.id);
});

router.post('/:courseId/assignments/:assignmentId/submit', requireAuth, upload.single('submission'), (req, res) => {
  if (req.file) {
    Submission.submit(req.params.assignmentId, req.session.user.id, req.file.filename, req.file.originalname);
    req.session.flash = { type: 'success', message: 'Nộp bài thành công.' };
  } else {
    req.session.flash = { type: 'danger', message: 'Lỗi nộp bài.' };
  }
  res.redirect('/student/courses/' + req.params.courseId);
});

router.get('/:courseId/assignments/:assignmentId/submit', requireAuth, (req, res) => {
  const courseId = req.params.courseId;
  const assignmentId = req.params.assignmentId;
  
  const course = Course.getById(courseId);
  const assignment = Assignment.getById(assignmentId);
  
  if (!course || !assignment) return res.redirect('/student/dashboard');

  const submissions = Submission.getByUserAndAssignment(req.session.user.id, assignmentId);
  
  res.render('student/submit', { course, assignment, submissions, title: 'Nộp bài - ' + assignment.title });
});

module.exports = router;
