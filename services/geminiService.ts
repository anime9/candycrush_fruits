import { GoogleGenAI } from "@google/genai";
import { ItemType } from '../types';

const getClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) return null;
    return new GoogleGenAI({ apiKey });
};

export const generateLevelTheme = async (level: number, type: ItemType): Promise<string> => {
    const ai = getClient();
    if (!ai) return "Collect the items to win!";

    try {
        const themePrompt = `
            You are a creative game master for a Match-3 game.
            The current theme is: ${type.toLowerCase()}.
            The player is on Level ${level}.
            Generate a very short, witty, and encouraging "Level Mission Name" or "Story Snippet" (max 10 words).
            It should be fun and related to ${type === ItemType.FRUIT ? 'making juice or salad' : type === ItemType.ANIMAL ? 'a zoo party' : 'collecting treasures'}.
            Do not use quotes.
        `;

        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: themePrompt,
        });

        return response.text?.trim() || `Level ${level}: The adventure begins!`;
    } catch (e) {
        console.error("Gemini API Error", e);
        return `Level ${level}: Good luck!`;
    }
};

export const generateGameOverMessage = async (score: number, level: number): Promise<string> => {
    const ai = getClient();
    if (!ai) return "Game Over! Great effort!";

    try {
        const prompt = `
            The player just lost on Level ${level} with a score of ${score}.
            Write a funny, sarcastic but encouraging 1-sentence condolence message to make them want to try again.
        `;

         const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
        });

        return response.text?.trim() || "So close! Try again!";
    } catch (e) {
        return "Game Over! Try again!";
    }
};
