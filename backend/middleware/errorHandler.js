function errorHandler(err, req, res, next) {
  console.error('[API Error]', {
    method: req.method,
    path: req.path,
    statusCode: err.statusCode || 500,
    code: err.code || err.name || 'INTERNAL_ERROR',
    message: err.message
  });

  // Handle Multer upload errors
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Uploaded file exceeds the maximum allowed size limit (5MB).'
      });
    }
    return res.status(400).json({
      success: false,
      message: `File upload error: ${err.message}`
    });
  }

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    const formattedErrors = err.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed on submitted payload.',
      errors: formattedErrors
    });
  }

  // Handle MySQL Duplicate Entry Errors (ER_DUP_ENTRY)
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'A duplicate record already exists with the provided unique information.'
    });
  }

  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : 'An internal server error occurred. Please try again later.';

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { devDetails: err.message })
  });
}

module.exports = {
  errorHandler
};
