import 'dotenv/config';
import mongoose from 'mongoose';
import os from 'os';
import app from './app.js';
import connectDB from './config/db.js';
import { warmImageCache } from './controllers/mediaController.js';

const PORT = Number(process.env.PORT) || 9000;
const HOST = '0.0.0.0';

let httpServer = null;
let retryCount = 0;
const MAX_LISTEN_RETRIES = 3;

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

const listenOnPort = () => {
    httpServer = app.listen(PORT, HOST, () => {
        retryCount = 0;
        const localIp = getLocalIp();
        console.log(`server running http://localhost:${PORT}`);
        console.log(`network access http://${localIp}:${PORT}`);
        warmImageCache();
    });

    httpServer.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            if (retryCount < MAX_LISTEN_RETRIES) {
                retryCount += 1;
                console.warn(`Port ${PORT} busy, retrying (${retryCount}/${MAX_LISTEN_RETRIES})...`);
                setTimeout(listenOnPort, 1000);
                return;
            }
            console.error(
                `Port ${PORT} is already in use by another process. Stop the existing server before starting a new one.`
            );
            process.exit(1);
        }
        console.error('Server error:', err.message);
        process.exit(1);
    });
};

const startServer = async () => {
    const connected = await connectDB();

    if (!connected) {
        setTimeout(startServer, 3000);
        return;
    }

    listenOnPort();
};

const shutdown = async (signal) => {
    try {
        if (httpServer) {
            await new Promise((resolve) => httpServer.close(resolve));
        }
        if (mongoose.connection.readyState !== 0) {
            await mongoose.connection.close();
        }
    } catch {
        // ignore cleanup errors
    } finally {
        if (signal === 'SIGUSR2') {
            process.kill(process.pid, 'SIGUSR2');
        } else {
            process.exit(0);
        }
    }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGUSR2', () => shutdown('SIGUSR2'));

startServer();
