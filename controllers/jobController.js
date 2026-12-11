const { db } = require('../db');
const { sanitizeText, validateLength, isValidDate } = require('../utils/validators');

const JOB_TYPES = ['full-time', 'part-time', 'internship', 'contract'];
const JOB_STATUSES = ['open', 'closed'];

// Checks a complete job. Returns an error message, or null when everything is valid.
// The salary rule (0 or more) is checked here, not in the database.
const validateJob = (job) => {
    const titleError = validateLength(job.title, 'title', 3, 120);
    if (titleError) return titleError;

    const departmentError = validateLength(job.department, 'department', 2, 80);
    if (departmentError) return departmentError;

    const locationError = validateLength(job.location, 'location', 2, 80);
    if (locationError) return locationError;

    if (!JOB_TYPES.includes(job.jobType)) {
        return 'jobType must be full-time, part-time, internship or contract';
    }

    if (!Number.isFinite(job.salary) || job.salary < 0) {
        return 'salary must be a number of 0 or more';
    }

    const descriptionError = validateLength(job.description, 'description', 20, 5000);
    if (descriptionError) return descriptionError;

    if (!JOB_STATUSES.includes(job.status)) {
        return 'status must be open or closed';
    }

    if (job.deadline && !isValidDate(job.deadline)) {
        return 'deadline must be a date (YYYY-MM-DD)';
    }

    return null;
};

// Public job board (open jobs only, no login needed)
const retrieveOpenJobs = async (req, res) => {
    try {
        const query = `SELECT j.ID AS id, j.TITLE AS title, j.DEPARTMENT AS department, j.LOCATION AS location,
            j.JOB_TYPE AS jobType, j.SALARY AS salary, j.DESCRIPTION AS description,
            j.STATUS AS status, j.DEADLINE AS deadline
            FROM JOBS AS j WHERE j.STATUS = 'open'`;
        const [jobs] = await db.query(query);

        return res.status(200).json({
            status: "success",
            results: jobs.length,
            data: jobs
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Admin: every job (open and closed) with its number of applications
const retrieveAllJobs = async (req, res) => {
    try {
        const query = `SELECT j.ID AS id, j.TITLE AS title, j.DEPARTMENT AS department, j.LOCATION AS location,
            j.JOB_TYPE AS jobType, j.SALARY AS salary, j.DESCRIPTION AS description,
            j.STATUS AS status, j.DEADLINE AS deadline
            FROM JOBS AS j`;
        const [jobs] = await db.query(query);

        // Count the applications of each job
        const applicationsQuery = `SELECT JOB_ID AS jobId FROM APPLICATIONS`;
        const [applications] = await db.query(applicationsQuery);

        for (const job of jobs) {
            job.applicationCount = 0;

            for (const application of applications) {
                if (application.jobId === job.id) {
                    job.applicationCount++;
                }
            }
        }

        return res.status(200).json({
            status: "success",
            results: jobs.length,
            data: jobs
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrieveJobById = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid job ID"
        });
    }

    try {
        const query = `SELECT j.ID AS id, j.TITLE AS title, j.DEPARTMENT AS department, j.LOCATION AS location,
            j.JOB_TYPE AS jobType, j.SALARY AS salary, j.DESCRIPTION AS description,
            j.STATUS AS status, j.DEADLINE AS deadline
            FROM JOBS AS j WHERE j.ID = ?`;
        const [jobs] = await db.query(query, [id]);

        if (jobs.length === 0) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        // Remember the last viewed job
        res.cookie('lastViewedJob', String(id), {
            maxAge: 24 * 60 * 60 * 1000, // 24 hours
            httpOnly: true,
            secure: false, // Set to true in production
            sameSite: 'lax'
        });

        return res.status(200).json({
            data: jobs[0]
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const getLastViewedJob = async (req, res) => {
    const id = Number(req.cookies.lastViewedJob);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "No valid last viewed job"
        });
    }

    try {
        const query = `SELECT j.ID AS id, j.TITLE AS title, j.DEPARTMENT AS department, j.LOCATION AS location,
            j.JOB_TYPE AS jobType, j.SALARY AS salary, j.DESCRIPTION AS description,
            j.STATUS AS status, j.DEADLINE AS deadline
            FROM JOBS AS j WHERE j.ID = ?`;
        const [jobs] = await db.query(query, [id]);

        if (jobs.length === 0) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        return res.status(200).json({
            data: jobs[0]
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const createJob = async (req, res) => {
    const { title, department, location, jobType, salary, description, status, deadline } = req.body;

    if (!title || !department || !location || !jobType || salary === undefined || salary === '' || !description) {
        return res.status(400).json({
            message: "Please provide all required fields"
        });
    }

    const job = {
        title: sanitizeText(title),
        department: sanitizeText(department),
        location: sanitizeText(location),
        jobType: jobType,
        salary: Number(salary),
        description: sanitizeText(description),
        status: status || 'open',
        deadline: deadline || null
    };

    const jobError = validateJob(job);
    if (jobError) {
        return res.status(400).json({
            message: jobError
        });
    }

    try {
        const query = `INSERT INTO JOBS (TITLE, DEPARTMENT, LOCATION, JOB_TYPE, SALARY, DESCRIPTION, STATUS, DEADLINE)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await db.query(query, [job.title, job.department, job.location, job.jobType,
            job.salary, job.description, job.status, job.deadline]);

        const createdJobQuery = `SELECT j.ID AS id, j.TITLE AS title, j.DEPARTMENT AS department, j.LOCATION AS location,
            j.JOB_TYPE AS jobType, j.SALARY AS salary, j.DESCRIPTION AS description,
            j.STATUS AS status, j.DEADLINE AS deadline
            FROM JOBS AS j WHERE j.ID = ?`;
        const [newJob] = await db.query(createdJobQuery, [result.insertId]);

        return res.status(201).json({
            message: "Job created successfully",
            data: newJob[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Update a specific job by ID partial update (fields that are not sent keep their old value)
const updateJob = async (req, res) => {
    const id = Number(req.params.id);
    const { title, department, location, jobType, salary, description, status, deadline } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid job ID"
        });
    }

    try {
        const selectQuery = `SELECT j.ID AS id, j.TITLE AS title, j.DEPARTMENT AS department, j.LOCATION AS location,
            j.JOB_TYPE AS jobType, j.SALARY AS salary, j.DESCRIPTION AS description,
            j.STATUS AS status, j.DEADLINE AS deadline
            FROM JOBS AS j WHERE j.ID = ?`;
        const [jobs] = await db.query(selectQuery, [id]);

        if (jobs.length === 0) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        // Keep the old value for every field that was not sent
        const updatedTitle = sanitizeText(title || jobs[0].title);
        const updatedDepartment = sanitizeText(department || jobs[0].department);
        const updatedLocation = sanitizeText(location || jobs[0].location);
        const updatedJobType = jobType || jobs[0].jobType;
        const updatedDescription = sanitizeText(description || jobs[0].description);
        const updatedStatus = status || jobs[0].status;

        // A salary of 0 is allowed, so check for "not sent" instead of using ||
        let updatedSalary = Number(jobs[0].salary);
        if (salary !== undefined) {
            updatedSalary = Number(salary);
        }

        // An empty deadline removes the deadline
        let updatedDeadline = jobs[0].deadline;
        if (deadline !== undefined) {
            updatedDeadline = deadline || null;
        }

        const jobError = validateJob({
            title: updatedTitle,
            department: updatedDepartment,
            location: updatedLocation,
            jobType: updatedJobType,
            salary: updatedSalary,
            description: updatedDescription,
            status: updatedStatus,
            deadline: updatedDeadline
        });
        if (jobError) {
            return res.status(400).json({
                message: jobError
            });
        }

        const query = `UPDATE JOBS
            SET TITLE = ?, DEPARTMENT = ?, LOCATION = ?, JOB_TYPE = ?, SALARY = ?,
                DESCRIPTION = ?, STATUS = ?, DEADLINE = ?
            WHERE ID = ?`;
        await db.query(query, [updatedTitle, updatedDepartment, updatedLocation, updatedJobType, updatedSalary,
            updatedDescription, updatedStatus, updatedDeadline, id]);

        const updatedJobQuery = `SELECT j.ID AS id, j.TITLE AS title, j.DEPARTMENT AS department, j.LOCATION AS location,
            j.JOB_TYPE AS jobType, j.SALARY AS salary, j.DESCRIPTION AS description,
            j.STATUS AS status, j.DEADLINE AS deadline
            FROM JOBS AS j WHERE j.ID = ?`;
        const [updatedJob] = await db.query(updatedJobQuery, [id]);

        return res.status(200).json({
            message: "Job updated successfully",
            data: updatedJob[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Delete a specific job by ID
const deleteJob = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid job ID"
        });
    }

    try {
        // Delete the job's applications first (no ON DELETE CASCADE in the table)
        const deleteApplicationsQuery = `DELETE FROM APPLICATIONS WHERE JOB_ID = ?`;
        await db.query(deleteApplicationsQuery, [id]);

        const query = `DELETE FROM JOBS WHERE ID = ?`;
        const [result] = await db.query(query, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        return res.status(200).json({
            message: "Job deleted successfully"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

module.exports = {
    retrieveOpenJobs,
    retrieveAllJobs,
    retrieveJobById,
    getLastViewedJob,
    createJob,
    updateJob,
    deleteJob
};
