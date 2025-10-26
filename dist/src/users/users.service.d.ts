import { PrismaService } from '../common/prisma.service';
import { User } from './entities/user.entity';
export declare class UsersService {
    private prisma;
    constructor(prisma: PrismaService);
    create(userData: {
        email: string;
        username: string;
        password: string;
        firstName?: string;
        lastName?: string;
        singleDevice?: boolean;
    }): Promise<User>;
    findByLogin(login: string): Promise<any>;
    findById(id: string): Promise<User>;
    updatePassword(userId: string, newPassword: string): Promise<void>;
    updateDeviceMode(userId: string, singleDevice: boolean): Promise<User>;
    validatePassword(plainPassword: string, hashedPassword: string): Promise<boolean>;
    deactivateUser(userId: string): Promise<void>;
    getUserDevices(userId: string): Promise<{
        id: string;
        deviceId: string;
        deviceName: string | null;
        deviceType: string | null;
        browserName: string | null;
        osName: string | null;
        ipAddress: string | null;
        lastActivity: Date;
        country: string | null;
        city: string | null;
        createdAt: Date;
    }[]>;
}
