export function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500
  let message = err.message || 'Internal server error.'

  if (err.code === '22P02') {
    statusCode = 400
    message = 'Invalid ID format.'
  } else if (['22007', '22008', '23514'].includes(err.code)) {
    statusCode = 400
    message = 'Invalid data provided.'
  } else if (err.code === '23503') {
    statusCode = 409
    message = 'Operation conflicts with existing related records.'
  } else if (statusCode === 500) {
    message = 'Internal server error.'
  }

  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
  })
}
