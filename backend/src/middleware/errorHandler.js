const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || null;

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request payload.';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    const isExcelField = err.field === 'file';
    const isLogoField = err.field === 'logo';
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = isLogoField
        ? 'Logo file size exceeds the 2 MB limit.'
        : isExcelField
          ? 'Excel file size exceeds the 5 MB limit.'
          : 'File size exceeds the 10 MB limit.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = isLogoField
        ? 'Only 1 logo image can be uploaded at a time.'
        : isExcelField
          ? 'Only 1 Excel file can be uploaded at a time.'
          : 'Maximum 5 files can be uploaded at once.';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = req.originalUrl?.includes('/logo')
        ? 'Unexpected upload field name. Use "logo".'
        : req.originalUrl?.includes('/import')
          ? 'Unexpected upload field name. Use "file".'
          : 'Unexpected upload field name. Use "files".';
    } else {
      message = err.message || 'Invalid file upload request.';
    }
  } else if (err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with this unique value already exists.';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested record was not found.';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired.';
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'production') {
    console.error('Server Error:', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
};

module.exports = errorHandler;
