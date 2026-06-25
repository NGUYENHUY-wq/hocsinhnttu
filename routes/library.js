const express = require('express');
const router = express.Router();
const path = require('path');
const multer = require('multer');
const { requireAuth } = require('../middleware/auth');
const { Library, User } = require('../models');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads', 'library')),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

router.get('/', requireAuth, (req, res) => {
  const { search, category } = req.query;
  const documents = Library.getAll(search, category);
  
  // Get unique categories for filter
  const allDocs = Library.getAll();
  const categories = [...new Set(allDocs.map(d => d.category))];

  res.render('shared/library', { documents, categories, currentSearch: search, currentCategory: category, title: 'Thư viện Toàn năng', currentPage: 'library' });
});

router.post('/upload', requireAuth, upload.single('document'), (req, res) => {
  if (!req.file) {
    req.session.flash = { type: 'danger', message: 'Vui lòng chọn file hợp lệ.' };
    return res.redirect('/library');
  }
  const { title, description, category } = req.body;
  const filepath = '/uploads/library/' + req.file.filename;
  
  Library.create(title, description, req.file.originalname, filepath, category || 'Khác', req.session.user.id);
  
  // Gamification: Reward user for sharing
  User.addXp(req.session.user.id, 20);

  req.session.flash = { type: 'success', message: 'Tài liệu đã được chia sẻ thành công lên Thư viện! (+20 XP)' };
  res.redirect('/library');
});

router.get('/download/:id', requireAuth, (req, res) => {
  const doc = Library.getById(req.params.id);
  if (!doc) return res.status(404).send('Not found');
  
  const fullPath = path.join(__dirname, '..', doc.filepath);
  
  res.download(fullPath, doc.filename, (err) => {
    if (err) {
      console.error('Download error:', err);
      // Only set flash if headers are not sent yet
      if (!res.headersSent) {
        req.session.flash = { type: 'danger', message: 'Tệp tin không tồn tại hoặc đã bị xóa khỏi hệ thống.' };
        return res.redirect('/library');
      }
    } else {
      // Only increment if successfully downloaded
      Library.incrementDownload(doc.id);
    }
  });
});

module.exports = router;
