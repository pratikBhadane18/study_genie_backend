import Document from '../models/Document.js';
import { extractTextFromPdf, chunkText } from './pdfParser.js';
import { extractTextFromOffice } from './officeParser.js';

/**
 * Process a document: extract text, create chunks, and update the document
 * @param {string} documentId - The ID of the document to process
 * @returns {Promise<Object>} - The updated document
 */
export async function processDocument(documentId) {
    let document;

    try {
        // Find the document
        document = await Document.findById(documentId);

        if (!document) {
            throw new Error(`Document with ID ${documentId} not found`);
        }

        console.log(`Processing document: ${document.title} (${documentId})`);
        console.log(`File type: ${document.fileType}`);

        // Handle images - just mark as completed (no text extraction for now)
        if (document.fileType.startsWith('image/')) {
            console.log(`Image file detected - marking as completed without text extraction`);
            document.status = 'completed';
            await document.save();

            return {
                success: true,
                documentId,
                fileType: 'image',
                message: 'Image uploaded successfully (no text extraction)',
                status: 'completed'
            };
        }

        // Determine how to extract text based on file type
        let extractedText = '';

        const isPdf = document.fileType === 'application/pdf' || document.filepath.toLowerCase().endsWith('.pdf');

        // Define Office MIME types
        const isOffice =
            document.fileType === 'application/msword' ||
            document.fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
            document.fileType === 'application/vnd.ms-powerpoint' ||
            document.fileType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
            document.filepath.toLowerCase().match(/\.(doc|docx|ppt|pptx)$/);

        if (isPdf) {
            // Extract text from PDF
            console.log(`Extracting text from PDF source: ${document.filepath}`);
            extractedText = await extractTextFromPdf(document.filepath);
        } else if (isOffice) {
            // Extract text from Office Document
            console.log(`Extracting text from Office Document: ${document.filepath}`);
            extractedText = await extractTextFromOffice(document.filepath);
        } else {
            throw new Error(`Unsupported file type: ${document.fileType}`);
        }

        if (!extractedText || extractedText.trim().length === 0) {
            throw new Error('No text could be extracted from the document');
        }

        console.log(`Extracted ${extractedText.length} characters of text`);

        // Create chunks from the extracted text
        console.log('Creating text chunks...');
        const textChunks = chunkText(extractedText, 50, 50);

        console.log(`Created ${textChunks.length} chunks`);

        // Format chunks for database storage
        const formattedChunks = textChunks.map((content, index) => ({
            content,
            pageNumber: 1,
            chunkIndex: index
        }));

        // Update the document with extracted text, chunks, and status
        document.extractedText = extractedText;
        document.chunks = formattedChunks;
        document.status = 'completed';

        await document.save();

        console.log(`✓ Document ${documentId} processed successfully`);

        return {
            success: true,
            documentId,
            extractedTextLength: extractedText.length,
            chunksCreated: formattedChunks.length,
            status: 'completed'
        };

    } catch (error) {
        console.error(`Error processing document ${documentId}:`, error.message);

        // Update document status to failed
        if (document) {
            try {
                document.status = 'failed';
                await document.save();
            } catch (saveError) {
                console.error('Error updating document status to failed:', saveError.message);
            }
        }

        return {
            success: false,
            documentId,
            error: error.message,
            status: 'failed'
        };
    }
}

/**
 * Process document in background (simple async approach)
 * In production, this should be replaced with a queue system like Bull
 * @param {string} documentId - The ID of the document to process
 */
export function processDocumentInBackground(documentId) {
    // Fire and forget - process asynchronously
    processDocument(documentId)
        .then(result => {
            if (result.success) {
                console.log(`✓ Background processing completed for document ${documentId}`);
            } else {
                console.error(`✗ Background processing failed for document ${documentId}:`, result.error);
            }
        })
        .catch(error => {
            console.error(`✗ Unexpected error in background processing for document ${documentId}:`, error);
        });
}

/**
 * Smart dispatcher: Use queue if available, otherwise use background processing
 * @param {string} documentId - The ID of the document to process
 * @returns {Promise<void>}
 */
export async function dispatchDocumentProcessing(documentId) {
    const useQueue = process.env.USE_QUEUE === 'true';

    if (useQueue) {
        try {
            const { addToQueue } = await import('../config/queue.js');
            await addToQueue(documentId);
            console.log(`[Dispatcher] Document ${documentId} added to queue`);
        } catch (error) {
            console.warn(`[Dispatcher] Queue not available, falling back to background processing:`, error.message);
            processDocumentInBackground(documentId);
        }
    } else {
        console.log(`[Dispatcher] Using background processing for document ${documentId}`);
        processDocumentInBackground(documentId);
    }
}

/**
 * Queue-based processing function (for production with Bull)
 * Uncomment and use this when you set up Bull queue
 * 
 * import Queue from 'bull';
 * 
 * // Create a queue for document processing
 * const documentQueue = new Queue('document-processing', {
 *     redis: {
 *         host: process.env.REDIS_HOST || 'localhost',
 *         port: process.env.REDIS_PORT || 6379,
 *         password: process.env.REDIS_PASSWORD
 *     }
 * });
 * 
 * // Process jobs in the queue
 * documentQueue.process(async (job) => {
 *     const { documentId } = job.data;
 *     return await processDocument(documentId);
 * });
 * 
 * // Add job to queue
 * export async function queueDocumentProcessing(documentId) {
 *     await documentQueue.add(
 *         { documentId },
 *         {
 *             attempts: 3,
 *             backoff: {
 *                 type: 'exponential',
 *                 delay: 2000
 *             },
 *             removeOnComplete: true,
 *             removeOnFail: false
 *         }
 *     );
 *     console.log(`Document ${documentId} added to processing queue`);
 * }
 * 
 * export { documentQueue };
 */
