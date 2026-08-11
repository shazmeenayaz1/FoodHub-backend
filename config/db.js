import mongoose from 'mongoose';
import dns from 'dns';


dns.setDefaultResultOrder('ipv4first');

// Fail fast on queries when the DB is disconnected (instead of buffering/hanging)
mongoose.set('bufferCommands', false);

const connectDB = async () => {
    try {
        if (process.env.DATABASE) {
            await mongoose.connect(process.env.DATABASE, {
                serverSelectionTimeoutMS: 10000,
            });
            console.log("database connected");
        } else {
            console.log("No database connection string provided");
            process.exit(1);
        }
    } catch (error) {
        console.error("Database connection failed:", error.message);
        console.log("Retrying database connection in 3 seconds...");
        // Retry forever so a transient failure at startup (or a dropped
        // connection) never leaves the server running with a dead DB link.
        setTimeout(connectDB, 3000);
    }
};

// Auto-reconnect if the connection drops while the server is running
mongoose.connection.on('disconnected', () => {
    console.error("MongoDB disconnected — reconnecting in 3 seconds...");
    setTimeout(connectDB, 3000);
});

export default connectDB;
