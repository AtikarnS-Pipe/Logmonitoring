const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

require('dotenv').config({ path: './config/.env' });

const connectToDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected successfully');
    
    // สร้าง default user หากยังไม่มี
    await createDefaultUser();
    
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

const createDefaultUser = async () => {
  try {
    // ตรวจสอบว่ามี user อยู่แล้วหรือไม่
    const existingUser = await User.findOne();
    
    if (!existingUser) {
      const defaultUser = new User({
        username: process.env.DEFAULT_USERNAME,
        password: process.env.DEFAULT_PASSWORD,
        role: process.env.DEFAULT_ROLE
      });

      await defaultUser.save();
      console.log(`Default user created: ${process.env.DEFAULT_USERNAME}`);
      console.log(`Default password: ${process.env.DEFAULT_PASSWORD}`);
    } else {
      console.log('User already exists in database');
    }
  } catch (error) {
    console.error('Error creating default user:', error);
  }
};

module.exports = {connectToDatabase};