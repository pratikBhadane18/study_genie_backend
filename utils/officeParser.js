import axios from 'axios';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { getTextExtractor } from 'office-text-extractor';

/**
 * Extract text from Office documents (Word, PowerPoint)
 * @param {string} fileUrl - URL of the file (e.g., Cloudinary URL)
 * @returns {Promise<string>} - Extracted text
 */
export async function extractTextFromOffice(fileUrl) {
    const extractor = getTextExtractor();
    const tempDir = os.tmpdir();
    // Generate a safe unique filename
    const urlFilename = fileUrl.split('/').pop().split('?')[0] || 'document.tmp';
    const tempFilePath = path.join(tempDir, `temp_${Date.now()}_${urlFilename}`);

    try {
        console.log(`[Office Extract] Downloading from: ${fileUrl}`);
        const response = await axios.get(fileUrl, { responseType: 'arraybuffer' });

        // Write to temp file
        await fs.promises.writeFile(tempFilePath, Buffer.from(response.data));
        console.log(`[Office Extract] Saved to temp file: ${tempFilePath}`);

        // Extract text
        // Note: office-text-extractor expects a file path
        console.log(`[Office Extract] Extracting text...`);
        const text = await extractor.extractText({ input: tempFilePath, type: 'file' });

        console.log(`[Office Extract] Extracted ${text.length} characters`);
        return text;
    } catch (error) {
        console.error('[Office Extract] Error:', error.message);
        throw new Error(`Failed to extract text from Office document: ${error.message}`);
    } finally {
        // Cleanup temp file
        try {
            if (fs.existsSync(tempFilePath)) {
                await fs.promises.unlink(tempFilePath);
                console.log(`[Office Extract] Cleaned up temp file`);
            }
        } catch (cleanupError) {
            console.warn('[Office Extract] Warning: Failed to cleanup temp file', cleanupError.message);
        }
    }
}
