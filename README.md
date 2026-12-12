# hireflow-backend

HireFlow is a recruitment website. Candidates sign up, search jobs, apply with a
cover letter and follow their application through each stage. The HR admin posts
jobs, moves applications through the hiring stages and manages users. This repo
is the REST API, built with Node.js, Express and MySQL.

## Third-party packages
- express: web server and routes
- mysql2: connects to MySQL
- bcrypt: hashes passwords
- jsonwebtoken: creates the login token
- cookie-parser: reads the login cookie
- cors: lets the frontend call the API
- express-rate-limit: limits login attempts
- dotenv: reads settings from .env

## How to run
1. Install Node.js and MySQL, and create a database called hireflow.
2. Copy .env.example to .env and fill in your MySQL user, password and a JWT secret.
3. Run npm install
4. Run node server.js (the tables are created automatically).
5. The API runs at http://localhost:5000/api/v1
