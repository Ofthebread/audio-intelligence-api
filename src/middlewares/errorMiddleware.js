export function errorMiddleware(err, req, res, next) {
    console.error('Error:', err.message);
    console.error('Stack:', err.stack);

    res.status(err.status || 500).json({
        ok: false,
        message: err.message || 'Internal server error',
    });
}
