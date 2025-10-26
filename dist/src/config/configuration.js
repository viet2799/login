"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = () => ({
    port: parseInt(process.env.PORT || '3000', 10),
    database: {
        url: process.env.DATABASE_URL,
    },
    jwt: {
        secret: process.env.JWT_SECRET,
        refreshSecret: process.env.JWT_REFRESH_SECRET,
        expirationTime: process.env.JWT_EXPIRATION_TIME || '15m',
        refreshExpirationTime: process.env.JWT_REFRESH_EXPIRATION_TIME || '7d',
    },
    redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD,
    },
    session: {
        timeout: process.env.SESSION_TIMEOUT || '30m',
        maxDevicesPerUser: parseInt(process.env.MAX_DEVICES_PER_USER || '5', 10),
    },
    rateLimit: {
        max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
        window: parseInt(process.env.RATE_LIMIT_WINDOW || '15', 10),
    },
});
//# sourceMappingURL=configuration.js.map