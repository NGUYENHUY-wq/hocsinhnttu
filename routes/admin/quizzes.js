const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../../middleware/auth');
const { Quiz, Course } = require('../../models');

// GET / - List all quizzes with optional course filter
router.get('/', requireAdmin, (req, res) => {
  const courseId = req.query.course_id;
  const courses = Course.getAll();
  let quizzes = Quiz.getAll();

  if (courseId) {
    quizzes = quizzes.filter(q => q.course_id == courseId);
  }

  // Attach question count to each quiz
  quizzes.forEach(q => {
    const questions = Quiz.getQuestions(q.id);
    q.question_count = questions.length;
  });

  res.render('admin/quizzes', {
    quizzes,
    courses,
    courseId: courseId || '',
    title: 'Quản lý bài kiểm tra',
    currentPage: 'quizzes'
  });
});

// POST /add - Create a new quiz
router.post('/add', requireAdmin, (req, res) => {
  const { course_id, title, description, time_limit, max_attempts } = req.body;
  Quiz.create(course_id, title, description, time_limit || 30, max_attempts || 1);
  req.session.flash = { type: 'success', message: 'Thêm bài kiểm tra thành công.' };
  res.redirect('/admin/quizzes');
});

// POST /delete/:id - Delete a quiz
router.post('/delete/:id', requireAdmin, (req, res) => {
  Quiz.delete(req.params.id);
  req.session.flash = { type: 'success', message: 'Xóa bài kiểm tra thành công.' };
  res.redirect('/admin/quizzes');
});

// GET /:id/questions - Manage questions for a quiz
router.get('/:id/questions', requireAdmin, (req, res) => {
  const quiz = Quiz.getById(req.params.id);
  if (!quiz) {
    req.session.flash = { type: 'danger', message: 'Không tìm thấy bài kiểm tra.' };
    return res.redirect('/admin/quizzes');
  }
  const questions = Quiz.getQuestions(req.params.id);
  res.render('admin/quiz-questions', {
    quiz,
    questions,
    title: 'Câu hỏi: ' + quiz.title,
    currentPage: 'quizzes'
  });
});

// POST /:id/questions/add - Add a question with options
router.post('/:id/questions/add', requireAdmin, (req, res) => {
  const quizId = req.params.id;
  const { question_text, points, option_1, option_2, option_3, option_4, correct_option } = req.body;

  // Determine next order number
  const existingQuestions = Quiz.getQuestions(quizId);
  const orderNum = existingQuestions.length + 1;

  // Add the question
  const result = Quiz.addQuestion(quizId, question_text, 'multiple_choice', points || 1, orderNum);
  const questionId = result.lastInsertRowid;

  // Add the 4 options
  const options = [option_1, option_2, option_3, option_4];
  options.forEach((optText, index) => {
    const isCorrect = parseInt(correct_option) === (index + 1) ? 1 : 0;
    Quiz.addOption(questionId, optText, isCorrect);
  });

  req.session.flash = { type: 'success', message: 'Thêm câu hỏi thành công.' };
  res.redirect('/admin/quizzes/' + quizId + '/questions');
});

// POST /questions/:qid/delete - Delete a question
router.post('/questions/:qid/delete', requireAdmin, (req, res) => {
  const qid = req.params.qid;
  // Find the quiz_id before deleting so we can redirect back
  const questions = require('../../database').getDb().prepare('SELECT quiz_id FROM questions WHERE id = ?').get(qid);
  const quizId = questions ? questions.quiz_id : null;

  Quiz.deleteQuestion(qid);

  req.session.flash = { type: 'success', message: 'Xóa câu hỏi thành công.' };
  res.redirect(quizId ? '/admin/quizzes/' + quizId + '/questions' : '/admin/quizzes');
});

module.exports = router;
