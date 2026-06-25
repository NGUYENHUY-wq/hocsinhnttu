const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Assignment, Quiz, Course } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  const enrolledCourses = Course.getEnrolledCourses(userId);
  const events = [];
  
  enrolledCourses.forEach(c => {
    const assignments = Assignment.getByCourseId(c.id);
    assignments.forEach(a => {
      if (a.due_date) events.push({ title: a.title, date: a.due_date, type: 'assignment', course: c.name, courseId: c.id });
    });

    const quizzes = Quiz.getByCourseId(c.id);
    quizzes.forEach(q => {
      // Assuming a start or end date for quizzes, we mock it based on course if there is none
      // If quiz doesn't have due date in schema, we can skip or use an active window
    });
  });
  res.render('student/calendar', { events: JSON.stringify(events), title: 'Lịch học tập' });
});

module.exports = router;
