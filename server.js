import app from './app.js';
import connectDB from './config/db.js';
import dotenv from 'dotenv';
import os from 'os';

dotenv.config();

connectDB();

const PORT = process.env.PORT || 9000;
const HOST = '0.0.0.0';

const getLocalIp = () => {
    const interfaces = os.networkInterfaces();
    for (const addresses of Object.values(interfaces)) {
        for (const address of addresses ?? []) {
            if (address.family === 'IPv4' && !address.internal) {
                return address.address;
            }
        }
    }
    return 'localhost';
};

app.listen(PORT, HOST, () => {
    const localIp = getLocalIp();
    console.log(`server running http://localhost:${PORT}`);
    console.log(`network access http://${localIp}:${PORT}`);
});
