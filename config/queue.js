/**
 * Bull Queue Configuration for Document Processing (Production)
 * 
 * To enable Bull queue:
 * 1. Install dependencies: npm install bull redis
 * 2. Set up Redis server
 * 3. Add environment variables (see .env.example)
 * 4. Set USE_QUEUE=true in .env
 */

// Uncomment these imports when Bull is installed
// import Queue from 'bull';

let documentQueue = null;

/**
 * Initialize Bull queue for document processing
 * Only call this if Bull and Redis are set up
 */
export function initializeQueue() {
    // Uncomment when Bull is installed
    /*
    const Queue = require('bull');
    
    documentQueue = new Queue('document-processing', {
        redis: {
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT) || 6379,
            password: process.env.REDIS_PASSWORD || undefined
        },
        defaultJobOptions: {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000
            },
            removeOnComplete: 100, // Keep last 100 completed jobs
            removeOnFail: false // Keep failed jobs for debugging
        }
    });

    // Process jobs
    documentQueue.process(async (job) => {
        const { documentId } = job.data;
        console.log(`[Queue] Processing job ${job.id} for document: ${documentId}`);
        
        // Import here to avoid circular dependency
        const { processDocument } = await import('./documentProcessor.js');
        return await processDocument(documentId);
    });

    // Event listeners
    documentQueue.on('completed', (job, result) => {
        console.log(`[Queue] ✓ Job ${job.id} completed:`, result);
    });

    documentQueue.on('failed', (job, err) => {
        console.error(`[Queue] ✗ Job ${job.id} failed:`, err.message);
    });

    documentQueue.on('stalled', (job) => {
        console.warn(`[Queue] ⚠ Job ${job.id} stalled`);
    });

    console.log('✓ Bull queue initialized for document processing');
    */

    console.log('⚠ Bull queue not initialized. Install bull and redis to enable queue processing.');
}

/**
 * Add a document processing job to the queue
 * @param {string} documentId - Document ID to process
 * @returns {Promise<Object>} - Job object
 */
export async function addToQueue(documentId) {
    if (!documentQueue) {
        throw new Error('Queue not initialized. Call initializeQueue() first or set USE_QUEUE=false');
    }

    // Uncomment when Bull is installed
    /*
    const job = await documentQueue.add(
        { documentId },
        {
            jobId: `doc-${documentId}`, // Prevent duplicate jobs
            timeout: 300000 // 5 minutes timeout
        }
    );

    console.log(`[Queue] Document ${documentId} added to queue (Job ID: ${job.id})`);
    return job;
    */

    throw new Error('Queue not available. Install bull and redis packages.');
}

/**
 * Get queue statistics
 * @returns {Promise<Object>} - Queue stats
 */
export async function getQueueStats() {
    if (!documentQueue) {
        return { error: 'Queue not initialized' };
    }

    // Uncomment when Bull is installed
    /*
    const [waiting, active, completed, failed, delayed] = await Promise.all([
        documentQueue.getWaitingCount(),
        documentQueue.getActiveCount(),
        documentQueue.getCompletedCount(),
        documentQueue.getFailedCount(),
        documentQueue.getDelayedCount()
    ]);

    return {
        waiting,
        active,
        completed,
        failed,
        delayed,
        total: waiting + active + completed + failed + delayed
    };
    */

    return { error: 'Queue not available' };
}

/**
 * Clean up old jobs
 * @param {number} grace - Grace period in milliseconds
 */
export async function cleanQueue(grace = 24 * 60 * 60 * 1000) {
    if (!documentQueue) {
        console.log('Queue not initialized, nothing to clean');
        return;
    }

    // Uncomment when Bull is installed
    /*
    await documentQueue.clean(grace, 'completed');
    await documentQueue.clean(grace, 'failed');
    console.log(`[Queue] Cleaned jobs older than ${grace}ms`);
    */
}

export { documentQueue };
