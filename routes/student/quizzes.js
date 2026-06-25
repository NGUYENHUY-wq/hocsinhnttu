const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Quiz, Course, User, Badge } = require('../../models');

// GET / - List quizzes for enrolled courses
router.get('/', requireAuth, (req, res) => {
  const enrolledCourses = Course.getEnrolledCourses(req.session.user.id);
  const quizzesByCourse = {};
  enrolledCourses.forEach(c => {
    quizzesByCourse[c.id] = { course: c, quizzes: Quiz.getByCourseId(c.id) };
    quizzesByCourse[c.id].quizzes.forEach(q => {
      q.attempts = Quiz.getUserAttempts(q.id, req.session.user.id);
      q.questionCount = Quiz.getQuestions(q.id).length;
      const best = Quiz.getBestScore(q.id, req.session.user.id);
      q.bestScore = best && best.best_score !== null ? best.best_score : null;
      q.totalPoints = best ? best.total_points : 0;
    });
  });
  res.render('student/quizzes', { quizzesByCourse, title: 'Bài kiểm tra' });
});

// GET /:id/take - Take quiz page
router.get('/:id/take', requireAuth, (req, res) => {
  const quiz = Quiz.getById(req.params.id);
  if (!quiz) return res.redirect('/student/quizzes');
  const attempts = Quiz.getUserAttempts(quiz.id, req.session.user.id);
  if (quiz.max_attempts > 0 && attempts.filter(a => a.completed_at).length >= quiz.max_attempts) {
    req.session.flash = { type: 'warning', message: 'Bạn đã hết lượt làm bài.' };
    return res.redirect('/student/quizzes');
  }
  const questions = Quiz.getQuestions(quiz.id);
  // Shuffle options for each question
  questions.forEach(q => {
    q.options = q.options.sort(() => Math.random() - 0.5);
  });
  const attemptResult = Quiz.startAttempt(quiz.id, req.session.user.id);
  res.render('student/quiz-take', { quiz, questions, attemptId: attemptResult.lastInsertRowid, title: quiz.title });
});

// POST /:id/submit - Submit quiz
router.post('/:id/submit', requireAuth, (req, res) => {
  const quiz = Quiz.getById(req.params.id);
  const attemptId = parseInt(req.body.attempt_id);
  const questions = Quiz.getQuestions(quiz.id);
  let score = 0;
  let totalPoints = 0;
  questions.forEach(q => {
    totalPoints += q.points;
    const selectedOptionId = parseInt(req.body['q_' + q.id]);
    const correctOption = q.options.find(o => o.is_correct === 1);
    const isCorrect = correctOption && selectedOptionId === correctOption.id ? 1 : 0;
    if (isCorrect) score += q.points;
    Quiz.saveAnswer(attemptId, q.id, selectedOptionId || null, isCorrect);
  });
  Quiz.completeAttempt(attemptId, score, totalPoints);
  User.addXp(req.session.user.id, score * 10);
  Badge.checkAndAward(req.session.user.id);
  res.redirect('/student/quizzes/' + quiz.id + '/result/' + attemptId);
});

// GET /:id/result/:attemptId - View result
router.get('/:id/result/:attemptId', requireAuth, (req, res) => {
  const quiz = Quiz.getById(req.params.id);
  const attempt = Quiz.getAttemptById(req.params.attemptId);
  if (!quiz || !attempt) return res.redirect('/student/quizzes');
  const answers = Quiz.getAttemptAnswers(attempt.id);
  const questions = Quiz.getQuestions(quiz.id);
  res.render('student/quiz-result', { quiz, attempt, answers, questions, title: 'Kết quả - ' + quiz.title });
});

module.exports = router;
