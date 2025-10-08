// Global error handler middleware
const errorHandler = (err, req, res, next) => {
    console.error('API Error:', err);

    // Default error
    let error = { ...err };
    error.message = err.message;

    // SQLite constraint error
    if (err.code === 'SQLITE_CONSTRAINT') {
        const message = 'Database constraint violation';
        error = { message, statusCode: 400 };
    }

    // SQLite foreign key error
    if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
        const message = 'Foreign key constraint violation';
        error = { message, statusCode: 400 };
    }

    // SQLite unique constraint error
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        const message = 'Duplicate entry - unique constraint violation';
        error = { message, statusCode: 409 };
    }

    res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Server Error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
};

module.exports = errorHandler;
