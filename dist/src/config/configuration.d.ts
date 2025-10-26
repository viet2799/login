declare const _default: () => {
    port: number;
    database: {
        url: string | undefined;
    };
    jwt: {
        secret: string | undefined;
        refreshSecret: string | undefined;
        expirationTime: string;
        refreshExpirationTime: string;
    };
    redis: {
        host: string;
        port: number;
        password: string | undefined;
    };
    session: {
        timeout: string;
        maxDevicesPerUser: number;
    };
    rateLimit: {
        max: number;
        window: number;
    };
};
export default _default;
