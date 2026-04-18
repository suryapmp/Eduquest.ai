export type ClassLevel = '10th' | 'PUC I' | 'PUC II' | 'Both (PUC I & II)';
export type ExamType = 'Board' | 'CET' | 'NEET' | 'JEE';
export type ScopeType = 'Chapter' | 'Full Subject' | 'Topic Specific';
export type Subject = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'Science (General)';

export interface StudyContent {
  title: string;
  summary: string;
  keyTopics: string[];
  formulas: { name: string; formula: string; description: string }[];
  importantNotes: string[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface TopicSuggestion {
  title: string;
  description: string;
}
