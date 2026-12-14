CREATE DATABASE IF NOT EXISTS bsit_system;
USE bsit_system;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_no VARCHAR(30) UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('student','admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type ENUM('grade_verification','consultation') NOT NULL,
  appt_date DATE NOT NULL,
  appt_time TIME NOT NULL,
  notes VARCHAR(255),
  status ENUM('pending','approved','completed','rejected','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN
