import axios from 'axios';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import 'pdfjs-dist/legacy/build/pdf.worker.mjs';

async function extractTextFromPdf(pdfUrl) {
    try {
        console.log(`[PDF Extract] Downloading from: ${pdfUrl}`);
        const response = await axios.get(pdfUrl, {
            responseType: 'arraybuffer',
            timeout: 30000
        });

        console.log(`[PDF Extract] Downloaded ${response.data.byteLength} bytes`);
        const pdfData = new Uint8Array(response.data);

        const loadingTask = pdfjsLib.getDocument({
            data: pdfData,
            useSystemFonts: true,
            standardFontDataUrl: null
        });

        const pdfDocument = await loadingTask.promise;
        const numPages = pdfDocument.numPages;
        console.log(`[PDF Extract] PDF has ${numPages} pages`);

        let fullText = '';
        for (let pageNum = 1; pageNum <= numPages; pageNum++) {
            const page = await pdfDocument.getPage(pageNum);
            const textContent = await page.getTextContent();

            // Concatenate text items with spaces
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\n\n';
        }

        await pdfDocument.destroy();
        const finalText = fullText.trim();
        console.log(`[PDF Extract] Length: ${finalText.length} chars`);

        if (finalText.length === 0) {
            console.warn('[PDF Extract] WARNING: No text extracted. PDF may be image-based.');
        }

        return finalText;
    } catch (error) {
        console.error('[PDF Extract] Error:', error.message);
        throw new Error(`Failed to extract text from PDF: ${error.message}`);
    }
}

function cleanText(text) {
    return text
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]+/g, ' ')
        .trim();
}

function splitIntoParagraphs(text) {
    return text
        .split(/\n\n+/)
        .map(para => para.trim())
        .filter(para => para.length > 0);
}

function splitIntoWords(paragraph) {
    return paragraph.split(/\s+/).filter(word => word.length > 0);
}

function createOverlap(previousChunk, overlapSize) {
    const words = splitIntoWords(previousChunk);
    if (words.length <= overlapSize) return previousChunk;
    return words.slice(-overlapSize).join(' ');
}

function chunkText(text, chunkSize = 50, overlap = 50) {
    if (overlap >= chunkSize) overlap = Math.max(0, chunkSize - 1);

    const cleanedText = cleanText(text);
    const paragraphs = splitIntoParagraphs(cleanedText);
    const chunks = [];
    let currentChunk = '';
    let currentWordCount = 0;

    for (let i = 0; i < paragraphs.length; i++) {
        const paragraph = paragraphs[i];
        const paragraphWords = splitIntoWords(paragraph);
        const paragraphWordCount = paragraphWords.length;

        if (paragraphWordCount > chunkSize) {
            if (currentChunk.trim().length > 0) {
                chunks.push(currentChunk.trim());
                if (chunks.length > 0 && overlap > 0) {
                    const overlapText = createOverlap(chunks[chunks.length - 1], overlap);
                    currentChunk = overlapText;
                    currentWordCount = splitIntoWords(overlapText).length;
                } else {
                    currentChunk = '';
                    currentWordCount = 0;
                }
            }

            const step = Math.max(1, chunkSize - overlap);
            for (let j = 0; j < paragraphWords.length; j += step) {
                chunks.push(paragraphWords.slice(j, j + chunkSize).join(' '));
            }

            currentChunk = '';
            currentWordCount = 0;
            continue;
        }

        if (currentWordCount + paragraphWordCount > chunkSize) {
            if (currentChunk.trim().length > 0) {
                chunks.push(currentChunk.trim());
                if (overlap > 0) {
                    const overlapText = createOverlap(chunks[chunks.length - 1], overlap);
                    currentChunk = overlapText + '\n\n' + paragraph;
                    currentWordCount = splitIntoWords(overlapText).length + paragraphWordCount;
                } else {
                    currentChunk = paragraph;
                    currentWordCount = paragraphWordCount;
                }
            } else {
                currentChunk = paragraph;
                currentWordCount = paragraphWordCount;
            }
        } else {
            currentChunk = currentChunk.length > 0 ? currentChunk + '\n\n' + paragraph : paragraph;
            currentWordCount += paragraphWordCount;
        }
    }

    if (currentChunk.trim().length > 0) chunks.push(currentChunk.trim());

    if (chunks.length === 0 && cleanedText.length > 0) {
        const words = splitIntoWords(cleanedText);
        const step = Math.max(1, chunkSize - overlap);
        for (let i = 0; i < words.length; i += step) {
            chunks.push(words.slice(i, i + chunkSize).join(' '));
        }
    }

    return chunks;
}

export { extractTextFromPdf, chunkText };
