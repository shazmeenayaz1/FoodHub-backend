import mongoose from 'mongoose';
import dns from 'dns';


dns.setDefaultResultOrder('ipv4first');

// Fail fast on queries when the DB is disconnected (instead of buffering/hanging)
mongoose.set('bufferCommands', false);

let retryTimer = null;
let connectPromise = null;

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) return true;
    if (connectPromise) return connectPromise;

    connectPromise = (async () => {
        try {
            if (!process.env.DATABASE) {
                console.log("No database connection string provided");
                return false;
            }

            await mongoose.connect(process.env.DATABASE, {
                serverSelectionTimeoutMS: 10000,
                maxPoolSize: 10,
            });
            console.log("database connected");
            return true;
        } catch (error) {
            console.error("Database connection failed:", error.message);
            return false;
        } finally {
            connectPromise = null;
        }
    })();

    return connectPromise;
};

// Auto-reconnect if the connection drops while a persistent server is running
if (!process.env.VERCEL) {
    mongoose.connection.on('disconnected', () => {
        if (retryTimer) clearTimeout(retryTimer);
        console.error("MongoDB disconnected — retrying in 3 seconds...");
        retryTimer = setTimeout(() => {
            if (mongoose.connection.readyState === 0 && !connectPromise) {
                connectDB();
            }
        }, 3000);
    });
}

export default connectDB;
