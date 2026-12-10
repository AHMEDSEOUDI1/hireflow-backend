const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
dotenv.config();

const db = mysql.createPool({
    host: "localhost",
    port: 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
}); // configs

// Create User Table
// Candidates ('user') and HR staff ('admin')
const createUserTable = `CREATE TABLE IF NOT EXISTS USERS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USERNAME VARCHAR(50) NOT NULL,
        EMAIL VARCHAR(255) UNIQUE NOT NULL,
        PASSWORD VARCHAR(255) NOT NULL,
        ROLE ENUM('admin', 'user') NOT NULL DEFAULT 'user',
        PHONE VARCHAR(20) NULL,
        HEADLINE VARCHAR(120) NULL
)`;

// Create Job Table
// Salary >= 0 is checked in jobController.js
const createJobTable = `CREATE TABLE IF NOT EXISTS JOBS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        TITLE VARCHAR(120) NOT NULL,
        DEPARTMENT VARCHAR(80) NOT NULL,
        LOCATION VARCHAR(80) NOT NULL,
        JOB_TYPE ENUM('full-time', 'part-time', 'internship', 'contract') NOT NULL,
        SALARY DECIMAL(10,2) NOT NULL,
        DESCRIPTION TEXT NOT NULL,
        STATUS ENUM('open', 'closed') NOT NULL DEFAULT 'open',
        DEADLINE VARCHAR(10) NULL
)`;

// Create Application Table
// One row per candidate per job
// Deleting a user or a job first deletes their applications in the controller code
const createApplicationTable = `CREATE TABLE IF NOT EXISTS APPLICATIONS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USER_ID INT NOT NULL,
        JOB_ID INT NOT NULL,
        COVER_LETTER TEXT NOT NULL,
        STATUS ENUM('submitted', 'screening', 'interview', 'offered', 'hired', 'rejected', 'withdrawn')
            NOT NULL DEFAULT 'submitted',
        INTERVIEW_DATE VARCHAR(10) NULL,
        ADMIN_NOTE VARCHAR(500) NULL,
        FOREIGN KEY (USER_ID) REFERENCES USERS(ID),
        FOREIGN KEY (JOB_ID) REFERENCES JOBS(ID),
        UNIQUE (USER_ID, JOB_ID)
)`;

module.exports = {
    db,
    createUserTable,
    createJobTable,
    createApplicationTable
}
