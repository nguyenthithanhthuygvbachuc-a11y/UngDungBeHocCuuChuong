import { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';

/**
 * Vercel Serverless Function to interact with the Google Gemini API.
 * This function acts as a secure proxy, preventing the API key from being exposed on the frontend.
 *
 * It expects a POST request with a JSON body containing a 'prompt' string.
 *
 * @param req The VercelRequest object.
 * @param res The VercelResponse object.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Ensure the request method is POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed', message: 'Only POST requests are accepted.' });
  }

  // Ensure the API key is set in environment variables
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('GEMINI_API_KEY is not set in environment variables.');
    return res.status(500).json({ error: 'Server Error', message: 'Gemini API key not configured.' });
  }

  // Parse the request body
  const { prompt } = req.body;

  // Validate the prompt
  if (typeof prompt !== 'string' || prompt.trim() === '') {
    return res.status(400).json({ error: 'Bad Request', message: 'A valid "prompt" string is required in the request body.' });
  }

  try {
    // Initialize GoogleGenAI client with the API key
    const ai = new GoogleGenAI({ apiKey: apiKey });

    // Call the Gemini API
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash', // As per strict requirement
      contents: [{ parts: [{ text: prompt }] }],
    });

    // Extract the text response
    const text = response.text;

    // Return the response as JSON
    res.status(200).json({ text });

  } catch (error) {
    console.error('Error calling Gemini API:', error);
    if (error instanceof Error) {
      return res.status(500).json({ error: 'Gemini API Error', message: error.message });
    }
    return res.status(500).json({ error: 'Internal Server Error', message: 'An unknown error occurred.' });
  }
}
