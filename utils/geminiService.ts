/**
 * Calls the Vercel Serverless Function for Gemini API interaction.
 * This function serves as the frontend client for the `/api/gemini` endpoint.
 *
 * @param prompt The text prompt to send to the Gemini model.
 * @returns A Promise that resolves to the text response from the Gemini model.
 * @throws An error if the API call fails or returns an unexpected response.
 */
export async function callGeminiApi(prompt: string): Promise<string> {
  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || `API call failed with status ${response.status}`);
    }

    const data: { text: string } = await response.json();
    return data.text;
  } catch (error) {
    console.error('Error communicating with Gemini API via serverless function:', error);
    if (error instanceof Error) {
      throw new Error(`Không thể kết nối với Gia sư AI: ${error.message}`);
    }
    throw new Error('Không thể kết nối với Gia sư AI do lỗi không xác định.');
  }
}
