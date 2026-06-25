const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { StudyPlan } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const tasks = StudyPlan.getByUser(req.session.user.id);
  res.render('student/study-plan', { tasks, title: 'Kế hoạch học tập', currentPage: 'study-plan' });
});

router.post('/task', requireAuth, (req, res) => {
  const { title, description, due_date } = req.body;
  StudyPlan.create(req.session.user.id, title, description, due_date || null);
  res.redirect('/student/study-plan');
});

router.post('/task/:id/status', requireAuth, (req, res) => {
  const { status } = req.body;
  StudyPlan.updateStatus(req.params.id, req.session.user.id, status);
  res.json({ success: true });
});

router.post('/task/:id/delete', requireAuth, (req, res) => {
  StudyPlan.delete(req.params.id, req.session.user.id);
  res.redirect('/student/study-plan');
});

module.exports = router;
