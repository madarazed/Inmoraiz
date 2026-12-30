import logger from '../utils/logger.js';
import { NodeEnv } from '../constants/common.js';

const errorMiddleware = (err, req, res, next) => {
	if (res.headersSent) {
		return next(err);
	}

	if (err?.message === 'Origin not allowed by CORS') {
		return res.status(403).json({ error: 'Origin not allowed by CORS' });
	}

	logger.error(err.message, err.stack);

	res.status(500).json({
		message: 'Something went wrong!',
		...(process.env.NODE_ENV !== NodeEnv.Production && {
			error: {
				name: err.name,
				message: err.message,
				stack: err.stack,
			},
		}),
	});
};

export default errorMiddleware;
export { errorMiddleware };
