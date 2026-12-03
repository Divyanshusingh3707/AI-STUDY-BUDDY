
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { GoogleGenAI } = require('@google/genai');

// Initialize Gemini AI
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const app = express();

app.use(cors());
app.use(express.json());

// Test routes
app.get('/', (req, res) => {
    res.send('AI Study Buddy Backend is running!');
});

app.get('/test', (req, res) => {
    res.send('Correct server.js file is running!');
});

// Wait helper
const wait = (ms) =>
    new Promise(resolve => setTimeout(resolve, ms));

// Gemini API route
app.post('/api/chat', async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || !message.trim()) {
            return res.status(400).json({
                error: 'Please enter a question.'
            });
        }

        let response;

        // Retry temporary high-demand errors up to 2 times
        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                response = await ai.models.generateContent({
                    model: 'gemini-3.8-flash',
                    contents: message
                });

                break;

            } catch (error) {
                const status = Number(error.status || error.code);

                const isTemporary =
                    status === 503 ||
                    status === 429 ||
                    /high demand|overloaded|temporarily unavailable/i.test(
                        error.message || ''
                    );

                console.error(
                    `Gemini attempt ${attempt + 1} failed:`,
                    error.message
                );

                if (!isTemporary || attempt === 2) {
                    throw error;
                }

                await wait(1000 * (attempt + 1));
            }
        }

        if (!response || !response.text) {
            throw new Error('Gemini returned an empty response.');
        }

        res.json({
            reply: response.text
        });

    } catch (error) {
        console.error('Gemini API Error:', error);

        const status = Number(error.status || error.code);

        if (status === 429) {
            return res.status(429).json({
                error: 'Gemini API request limit reached. Please try again later.'
            });
        }

        if (
            status === 503 ||
            /high demand|overloaded|temporarily unavailable/i.test(
                error.message || ''
            )
        ) {
            return res.status(503).json({
                error: 'Gemini is experiencing high demand. Please try again in a moment.'
            });
        }

        res.status(500).json({
            error: 'Unable to generate an answer. Please check your API configuration and try again.'
        });
    }
});


// Notes Summarizer API
app.post('/api/summarize', async (req, res) => {
    try {
        const { notes } = req.body;

        if (!notes || !notes.trim()) {
            return res.status(400).json({
                error: 'Please provide notes to summarize.'
            });
        }

        const prompt = `
        You are an expert study assistant.

        Summarize the following study notes for a student.

        Follow these instructions:
        1. Use simple and easy language.
        2. Include important definitions.
        3. Explain important concepts clearly.
        4. Use bullet points and headings.
        5. Include relevant examples.
        6. Do not remove important information.

        Study Notes:
        ${notes}
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: prompt
        });

        res.json({
            summary: response.text
        });

    } catch (error) {
        console.error('Summarizer Error:', error);

        res.status(500).json({
            error: 'Unable to summarize notes. Please try again.'
        });
    }
});


// =====================================
// MCQ GENERATOR API
// =====================================

app.post('/api/quiz', async (req, res) => {
    try {
        const { topic, difficulty, questionCount } = req.body;

        // Validate input
        if (!topic || !topic.trim()) {
            return res.status(400).json({
                error: 'Please enter a quiz topic.'
            });
        }

        const count = Number(questionCount);

        if (![5, 10].includes(count)) {
            return res.status(400).json({
                error: 'Question count must be 5 or 10.'
            });
        }

        const validDifficulties = ['Easy', 'Medium', 'Hard'];

        if (!validDifficulties.includes(difficulty)) {
            return res.status(400).json({
                error: 'Please select a valid difficulty.'
            });
        }

        const prompt = `
You are an expert educational quiz generator.

Generate exactly ${count} multiple-choice questions about:
Topic: ${topic}
Difficulty: ${difficulty}

Follow these rules:
1. Generate exactly ${count} questions.
2. Each question must have exactly 4 options.
3. Questions must be educational and factually correct.
4. Avoid duplicate questions.
5. Keep the questions appropriate for the selected difficulty.
6. Provide the correct answer as a zero-based option index (0, 1, 2, or 3).
7. Provide a short explanation for every correct answer.

Return ONLY valid JSON in this exact format:

{
  "questions": [
    {
      "question": "Question text?",
      "options": [
        "Option A",
        "Option B",
        "Option C",
        "Option D"
      ],
      "answer": 0,
      "explanation": "Explanation of the correct answer."
    }
  ]
}

Do not include Markdown or additional text.
`;

        const response = await ai.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: prompt
        });

        if (!response || !response.text) {
            throw new Error('Gemini returned an empty response.');
        }

        // Extract JSON from Gemini response
        let responseText = response.text.trim();

        responseText = responseText
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/, '')
            .replace(/\s*```$/, '');

        const jsonStart = responseText.indexOf('{');
        const jsonEnd = responseText.lastIndexOf('}');

        if (jsonStart === -1 || jsonEnd === -1) {
            throw new Error('Gemini did not return valid JSON.');
        }

        const quizData = JSON.parse(
            responseText.substring(jsonStart, jsonEnd + 1)
        );

        // Validate generated questions
        if (
            !Array.isArray(quizData.questions) ||
            quizData.questions.length !== count
        ) {
            throw new Error('Invalid number of questions generated.');
        }

        const validQuestions = quizData.questions.every(question =>
            typeof question.question === 'string' &&
            Array.isArray(question.options) &&
            question.options.length === 4 &&
            question.options.every(option => typeof option === 'string') &&
            Number.isInteger(question.answer) &&
            question.answer >= 0 &&
            question.answer <= 3
        );

        if (!validQuestions) {
            throw new Error('Gemini generated an invalid question format.');
        }

        // Send quiz to frontend
        res.json({
            success: true,
            questions: quizData.questions
        });

    } catch (error) {
        console.error('MCQ Generator Error:', error);

        res.status(500).json({
            error: 'Unable to generate quiz. Please try again.'
        });
    }
});



// Start server
const PORT = 5000;

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
