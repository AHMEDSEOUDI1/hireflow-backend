const { db } = require('../db');
const { sanitizeText, validateLength, isValidDate } = require('../utils/validators');

// Recruitment workflow: where HR may move an application from each status
//   submitted -> screening -> interview -> offered -> hired
//   (any of the first four can also go to rejected)
const NEXT_STATUSES = {
    submitted: ['screening', 'rejected'],
    screening: ['interview', 'rejected'],
    interview: ['offered', 'rejected'],
    offered: ['hired', 'rejected'],
    hired: [],
    rejected: [],
    withdrawn: []
};

// After these the application is finished
const FINAL_STATUSES = ['hired', 'rejected', 'withdrawn'];

// Every status in the APPLICATIONS table
const STATUSES = ['submitted', 'screening', 'interview', 'offered', 'hired', 'rejected', 'withdrawn'];

// Candidate applies for a job   body: { jobId, coverLetter }
const applyForJob = async (req, res) => {
    const jobId = Number(req.body.jobId);
    const coverLetter = sanitizeText(req.body.coverLetter);

    if (!Number.isSafeInteger(jobId) || jobId <= 0) {
        return res.status(400).json({
            message: "Invalid job ID"
        });
    }

    const coverLetterError = validateLength(coverLetter, 'coverLetter', 50, 3000);
    if (coverLetterError) {
        return res.status(400).json({
            message: coverLetterError
        });
    }

    try {
        const jobQuery = `SELECT STATUS AS status FROM JOBS WHERE ID = ?`;
        const [jobs] = await db.query(jobQuery, [jobId]);

        if (jobs.length === 0) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        if (jobs[0].status !== 'open') {
            return res.status(409).json({
                message: "This job is no longer accepting applications"
            });
        }

        const existingQuery = `SELECT ID AS id, STATUS AS status FROM APPLICATIONS WHERE USER_ID = ? AND JOB_ID = ?`;
        const [existing] = await db.query(existingQuery, [req.user.id, jobId]);
        let applicationId;

        if (existing.length > 0 && existing[0].status !== 'withdrawn') {
            return res.status(409).json({
                message: "You have already applied for this job"
            });
        } else if (existing.length > 0) {
            // Applied before and withdrew: open the same application again (UNIQUE allows one per job)
            const query = `UPDATE APPLICATIONS
                SET STATUS = 'submitted', COVER_LETTER = ?, INTERVIEW_DATE = NULL, ADMIN_NOTE = NULL
                WHERE ID = ?`;
            await db.query(query, [coverLetter, existing[0].id]);
            applicationId = existing[0].id;
        } else {
            const query = `INSERT INTO APPLICATIONS (USER_ID, JOB_ID, COVER_LETTER) VALUES (?, ?, ?)`;
            const [result] = await db.query(query, [req.user.id, jobId, coverLetter]);
            applicationId = result.insertId;
        }

        // The application with its job title and the candidate's name (INNER JOIN)
        const createdApplicationQuery = `SELECT a.ID AS id, a.STATUS AS status, a.COVER_LETTER AS coverLetter,
            a.INTERVIEW_DATE AS interviewDate, a.ADMIN_NOTE AS adminNote,
            j.ID AS jobId, j.TITLE AS jobTitle, j.DEPARTMENT AS department, j.LOCATION AS location,
            u.ID AS userId, u.USERNAME AS applicantName, u.EMAIL AS applicantEmail
            FROM APPLICATIONS AS a
            INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
            INNER JOIN USERS AS u ON a.USER_ID = u.ID
            WHERE a.ID = ?`;
        const [newApplication] = await db.query(createdApplicationQuery, [applicationId]);

        return res.status(201).json({
            message: "Application submitted successfully",
            data: newApplication[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Candidate: my own applications
const getMyApplications = async (req, res) => {
    try {
        const query = `SELECT a.ID AS id, a.STATUS AS status, a.COVER_LETTER AS coverLetter,
            a.INTERVIEW_DATE AS interviewDate, a.ADMIN_NOTE AS adminNote,
            j.ID AS jobId, j.TITLE AS jobTitle, j.DEPARTMENT AS department, j.LOCATION AS location,
            u.ID AS userId, u.USERNAME AS applicantName, u.EMAIL AS applicantEmail
            FROM APPLICATIONS AS a
            INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
            INNER JOIN USERS AS u ON a.USER_ID = u.ID
            WHERE a.USER_ID = ?`;
        const [applications] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: applications.length,
            data: applications
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Candidate withdraws their own application
const withdrawApplication = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid application ID"
        });
    }

    try {
        const selectQuery = `SELECT a.ID AS id, a.STATUS AS status, a.COVER_LETTER AS coverLetter,
            a.INTERVIEW_DATE AS interviewDate, a.ADMIN_NOTE AS adminNote,
            j.ID AS jobId, j.TITLE AS jobTitle, j.DEPARTMENT AS department, j.LOCATION AS location,
            u.ID AS userId, u.USERNAME AS applicantName, u.EMAIL AS applicantEmail
            FROM APPLICATIONS AS a
            INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
            INNER JOIN USERS AS u ON a.USER_ID = u.ID
            WHERE a.ID = ?`;
        const [applications] = await db.query(selectQuery, [id]);

        // Someone else's application is treated as "not found"
        if (applications.length === 0 || applications[0].userId !== req.user.id) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        if (FINAL_STATUSES.includes(applications[0].status)) {
            return res.status(409).json({
                message: `This application is already ${applications[0].status}`
            });
        }

        const query = `UPDATE APPLICATIONS SET STATUS = 'withdrawn', INTERVIEW_DATE = NULL WHERE ID = ?`;
        await db.query(query, [id]);

        return res.status(200).json({
            message: "Application withdrawn"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Admin: all applications
const retrieveAllApplications = async (req, res) => {
    try {
        const query = `SELECT a.ID AS id, a.STATUS AS status, a.COVER_LETTER AS coverLetter,
            a.INTERVIEW_DATE AS interviewDate, a.ADMIN_NOTE AS adminNote,
            j.ID AS jobId, j.TITLE AS jobTitle, j.DEPARTMENT AS department, j.LOCATION AS location,
            u.ID AS userId, u.USERNAME AS applicantName, u.EMAIL AS applicantEmail
            FROM APPLICATIONS AS a
            INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
            INNER JOIN USERS AS u ON a.USER_ID = u.ID`;
        const [applications] = await db.query(query);

        return res.status(200).json({
            status: "success",
            results: applications.length,
            data: applications
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Admin, or the candidate who owns the application
const retrieveApplicationById = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid application ID"
        });
    }

    try {
        const query = `SELECT a.ID AS id, a.STATUS AS status, a.COVER_LETTER AS coverLetter,
            a.INTERVIEW_DATE AS interviewDate, a.ADMIN_NOTE AS adminNote,
            j.ID AS jobId, j.TITLE AS jobTitle, j.DEPARTMENT AS department, j.LOCATION AS location,
            u.ID AS userId, u.USERNAME AS applicantName, u.EMAIL AS applicantEmail
            FROM APPLICATIONS AS a
            INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
            INNER JOIN USERS AS u ON a.USER_ID = u.ID
            WHERE a.ID = ?`;
        const [applications] = await db.query(query, [id]);

        if (applications.length === 0 || (req.user.role !== 'admin' && applications[0].userId !== req.user.id)) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        return res.status(200).json({
            data: applications[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Admin moves an application to the next stage   body: { status, interviewDate, adminNote }
const updateApplicationStatus = async (req, res) => {
    const id = Number(req.params.id);
    const { status, interviewDate } = req.body;
    const adminNote = sanitizeText(req.body.adminNote);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid application ID"
        });
    }

    if (!STATUSES.includes(status) || status === 'withdrawn') {
        return res.status(400).json({
            message: "Invalid status"
        });
    }

    if (status === 'interview' && !isValidDate(interviewDate)) {
        return res.status(400).json({
            message: "Choose the interview date"
        });
    }

    if (adminNote.length > 500) {
        return res.status(400).json({
            message: "adminNote must be at most 500 characters"
        });
    }

    try {
        const selectQuery = `SELECT a.ID AS id, a.STATUS AS status, a.COVER_LETTER AS coverLetter,
            a.INTERVIEW_DATE AS interviewDate, a.ADMIN_NOTE AS adminNote,
            j.ID AS jobId, j.TITLE AS jobTitle, j.DEPARTMENT AS department, j.LOCATION AS location,
            u.ID AS userId, u.USERNAME AS applicantName, u.EMAIL AS applicantEmail
            FROM APPLICATIONS AS a
            INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
            INNER JOIN USERS AS u ON a.USER_ID = u.ID
            WHERE a.ID = ?`;
        const [applications] = await db.query(selectQuery, [id]);

        if (applications.length === 0) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        // Only the next step of the workflow is allowed (e.g. not submitted -> hired)
        if (!NEXT_STATUSES[applications[0].status].includes(status)) {
            return res.status(409).json({
                message: `Cannot move an application from ${applications[0].status} to ${status}`
            });
        }

        // Keep the interview date for the later stages
        let newInterviewDate = applications[0].interviewDate;
        if (status === 'interview') {
            newInterviewDate = interviewDate;
        }

        const query = `UPDATE APPLICATIONS SET STATUS = ?, INTERVIEW_DATE = ?, ADMIN_NOTE = ? WHERE ID = ?`;
        await db.query(query, [status, newInterviewDate, adminNote || null, id]);

        const updatedApplicationQuery = `SELECT a.ID AS id, a.STATUS AS status, a.COVER_LETTER AS coverLetter,
            a.INTERVIEW_DATE AS interviewDate, a.ADMIN_NOTE AS adminNote,
            j.ID AS jobId, j.TITLE AS jobTitle, j.DEPARTMENT AS department, j.LOCATION AS location,
            u.ID AS userId, u.USERNAME AS applicantName, u.EMAIL AS applicantEmail
            FROM APPLICATIONS AS a
            INNER JOIN JOBS AS j ON a.JOB_ID = j.ID
            INNER JOIN USERS AS u ON a.USER_ID = u.ID
            WHERE a.ID = ?`;
        const [updatedApplication] = await db.query(updatedApplicationQuery, [id]);

        return res.status(200).json({
            message: `Application moved to ${status}`,
            data: updatedApplication[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Admin deletes an application
const deleteApplication = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid application ID"
        });
    }

    try {
        const query = `DELETE FROM APPLICATIONS WHERE ID = ?`;
        const [result] = await db.query(query, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        return res.status(200).json({
            message: "Application deleted successfully"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

module.exports = {
    applyForJob,
    getMyApplications,
    withdrawApplication,
    retrieveAllApplications,
    retrieveApplicationById,
    updateApplicationStatus,
    deleteApplication
};
