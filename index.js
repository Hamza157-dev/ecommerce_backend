import dotenv from 'dotenv';
import mongoose from 'mongoose';
import app from './app.js';
import { startBackgroundJobs } from './jobs/background.jobs.js';

dotenv.config();

mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch((err) => console.log(err));

app.listen(process.env.PORT, () => {
    console.log(`Server is running on port ${process.env.PORT}`);
    startBackgroundJobs();
});