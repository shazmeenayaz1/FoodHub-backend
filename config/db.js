import mongoose from 'mongoose';
import dns from 'dns';


dns.setDefaultResultOrder('ipv4first');

// Fail fast on queries when the DB is disconnected (instead of buffering/hanging)
mongoose.set('bufferCommands', false);

let retryTimer = null;
let isConnecting = false;

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) return true;
    if (isConnecting) return false;

    isConnecting = true;
    try {
        if (!process.env.DATABASE) {
            console.log("No database connection string provided");
            return false;
        }

        await mongoose.connect(process.env.DATABASE, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log("database connected");
        return true;
    } catch (error) {
        console.error("Database connection failed:", error.message);
        return false;
    } finally {
        isConnecting = false;
    }
};

// Auto-reconnect if the connection drops while the server is running
mongoose.connection.on('disconnected', () => {
    if (retryTimer) clearTimeout(retryTimer);
    console.error("MongoDB disconnected — retrying in 3 seconds...");
    retryTimer = setTimeout(() => {
        if (mongoose.connection.readyState === 0 && !isConnecting) {
            connectDB();
        }
    }, 3000);
});

export default connectDB;
