const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Course, Submission, Quiz, Assignment } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  const enrolledCourses = Course.getEnrolledCourses(userId);
  const courseGrades = enrolledCourses.map(course => {
    const progress = Course.getProgress(userId, course.id);
    const assignments = Assignment.getByCourseId(course.id);
    const quizzes = Quiz.getByCourseId(course.id);
    
    const assignmentGrades = assignments.map(a => {
      const subs = Submission.getByUserAndAssignment(userId, a.id);
      return { ...a, submissions: subs, latestGrade: subs.length > 0 ? subs[0].grade : null };
    });
    
    const quizGrades = quizzes.map(q => {
      const best = Quiz.getBestScore(q.id, userId);
      return { ...q, bestScore: best ? best.best_score : null, totalPoints: best ? best.total_points : 0 };
    });
    
    return { course, progress, assignmentGrades, quizGrades };
  });
  
  res.render('student/gradebook', { courseGrades, title: 'Bảng điểm' });
});

module.exports = router;
