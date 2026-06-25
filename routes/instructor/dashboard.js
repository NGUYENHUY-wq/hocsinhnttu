const express = require('express');
const router = express.Router();
const { requireInstructor } = require('../../middleware/auth');
const { Course, Transaction, User } = require('../../models');

router.get('/', requireInstructor, (req, res) => {
  const userId = req.session.user.id;
  const userFull = User.findById(userId);
  
  // Get revenue stats
  const revenueStats = Transaction.getRevenueByInstructor(userId);
  const totalRevenue = revenueStats ? revenueStats.total_revenue || 0 : 0;
  const salesCount = revenueStats ? revenueStats.sales_count || 0 : 0;
  
  // My share (70%)
  const myShare = totalRevenue * 0.7;

  // Recent sales
  const recentSales = Transaction.getSalesByInstructor(userId);

  // My courses
  const myCourses = Course.getByInstructorId(userId);

  res.render('instructor/dashboard', { 
    userFull, 
    totalRevenue, 
    myShare, 
    salesCount, 
    recentSales, 
    myCourses, 
    title: 'Instructor Dashboard' 
  });
});

module.exports = router;
