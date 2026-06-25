const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../../middleware/auth');
const { Submission } = require('../../models');

router.get('/', requireAdmin, (req, res) => {
  const submissions = Submission.getAllSubmissions();
  res.render('admin/submissions', { submissions, title: 'Bài nộp của sinh viên', currentPage: 'submissions' });
});

module.exports = router;
