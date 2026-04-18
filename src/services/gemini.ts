import { GoogleGenAI, Type } from "@google/genai";
import { ClassLevel, ExamType, ScopeType, StudyContent, QuizQuestion, TopicSuggestion, Subject } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function listChapters(
  classLevel: ClassLevel,
  subject: Subject
): Promise<string[]> {
  const prompt = `List the standard NCERT/Board chapters for:
  Class: ${classLevel}
  Subject: ${subject}
  
  Provide exactly the chapter names as a JSON array of strings.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    },
  });

  return JSON.parse(response.text || "[]");
}

export async function listSubTopics(
  chapter: string,
  subject: Subject
): Promise<string[]> {
  const prompt = `List the specific important topics or sub-topics for the chapter "${chapter}" in ${subject}.
  
  Provide exactly the topic names as a JSON array of strings.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    },
  });

  return JSON.parse(response.text || "[]");
}

export async function generateStudyContent(
  classLevel: ClassLevel,
  exam: ExamType,
  scope: ScopeType,
  subject: Subject,
  chapter: string,
  topic: string
): Promise<StudyContent> {
  const prompt = `Generate a comprehensive study guide for:
  Class: ${classLevel}
  Subject: ${subject}
  Exam: ${exam}
  Scope: ${scope}
  Selected Chapter: ${chapter}
  Selected Topic: ${topic}
  
  Provide the output in JSON format with the following structure:
  {
    "title": "Clear Title",
    "synopsis": "A very brief (1-2 sentence) overview of why this topic matters.",
    "summary": "Concise summary focusing on ${scope === 'Topic Specific' ? 'the specific topic' : 'the full chapter'}. Include key principles.",
    "keyTopics": ["Important topic 1", "Important topic 2"],
    "highlights": ["Key takeaway 1", "Key takeaway 2"],
    "definitions": [
       { "term": "Term Name", "meaning": "Simple explanation" }
    ],
    "formulas": [
      { 
        "name": "Formula Name", 
        "formula": "The formula in professional mathematical typography. Use standard symbols and unicode characters for clarity (e.g., Use 'Δ' instead of 'Delta', '×' instead of '*', 'v²' instead of 'v^2', 'm₁' instead of 'm1'). Ensure the format is mathematically accurate and elegant.", 
        "description": "What it represents and SI units if applicable" 
      }
    ],
    "importantNotes": ["Critical point for ${exam} exam", "Common trap for students"]
  }`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  return JSON.parse(response.text || "{}");
}

export async function generateMCQs(
  topic: string,
  count: number = 5
): Promise<QuizQuestion[]> {
  const prompt = `Generate ${count} multiple choice questions for the topic: "${topic}".
  The questions should be suitable for high school students preparing for competitive exams.
  
  Provide the output in JSON format as an array of objects:
  {
    "questions": [
      {
        "question": "The question text",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": "The exact text of the correct option",
        "explanation": "Brief explanation why it's correct"
      }
    ]
  }`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  const data = JSON.parse(response.text || "{\"questions\": []}");
  return data.questions;
}

export async function generateSuggestions(
  topic: string
): Promise<TopicSuggestion[]> {
  const prompt = `Based on the topic "${topic}", suggest 3 next relevant topics or sub-topics that a student should study.
  
  Provide the output in JSON format as an array of objects:
  [
    { "title": "Topic Title", "description": "Why this topic is next" }
  ]`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  return JSON.parse(response.text || "[]");
}
