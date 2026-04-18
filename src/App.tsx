/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  BookOpen, 
  FileText, 
  Download, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCcw,
  GraduationCap,
  Calculator,
  ListTodo,
  ArrowRight,
  Brain,
  Lightbulb
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

import { 
  ClassLevel, 
  ExamType, 
  ScopeType, 
  StudyContent, 
  QuizQuestion, 
  TopicSuggestion,
  Subject
} from './types';
import { 
  generateStudyContent, 
  generateMCQs, 
  generateSuggestions,
  listChapters,
  listSubTopics
} from './services/gemini';

export default function App() {
  const [classLevel, setClassLevel] = useState<ClassLevel>('10th');
  const [subject, setSubject] = useState<Subject>('Physics');
  const [exam, setExam] = useState<ExamType>('Board');
  const [scope, setScope] = useState<ScopeType>('Chapter');
  
  const [chapters, setChapters] = useState<string[]>([]);
  const [selectedChapter, setSelectedChapter] = useState('');
  const [subTopics, setSubTopics] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [isMenuLoading, setIsMenuLoading] = useState(false);
  const [content, setContent] = useState<StudyContent | null>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [suggestions, setSuggestions] = useState<TopicSuggestion[] | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizScore, setQuizScore] = useState<{ correct: number; total: number } | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleQuizCount, setVisibleQuizCount] = useState(3);

  const contentRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<HTMLDivElement>(null);

  // Fetch chapters when class or subject changes
  useEffect(() => {
    const fetchChapters = async () => {
      setIsMenuLoading(true);
      try {
        const list = await listChapters(classLevel, subject);
        setChapters(list);
        if (list.length > 0) setSelectedChapter(list[0]);
        else setSelectedChapter('');
      } catch (error) {
        console.error('Failed to fetch chapters:', error);
      } finally {
        setIsMenuLoading(false);
      }
    };
    fetchChapters();
  }, [classLevel, subject]);

  // Fetch sub-topics when chapter changes
  useEffect(() => {
    if (!selectedChapter) {
      setSubTopics([]);
      setSelectedTopic('');
      return;
    }
    const fetchSubTopics = async () => {
      setIsMenuLoading(true);
      try {
        const list = await listSubTopics(selectedChapter, subject);
        setSubTopics(list);
        if (list.length > 0) setSelectedTopic(list[0]);
        else setSelectedTopic('');
      } catch (error) {
        console.error('Failed to fetch sub-topics:', error);
      } finally {
        setIsMenuLoading(false);
      }
    };
    fetchSubTopics();
  }, [selectedChapter, subject]);

  const handleGenerate = async () => {
    if (!selectedChapter) return;
    setIsLoading(true);
    setQuizScore(null);
    setSelectedAnswers({});
    setShowQuiz(false);
    
    try {
      const topicToGenerate = scope === 'Topic Specific' ? selectedTopic : selectedChapter;
      const [newContent, newSuggestions] = await Promise.all([
        generateStudyContent(classLevel, exam, scope, subject, selectedChapter, topicToGenerate),
        generateSuggestions(topicToGenerate)
      ]);
      setContent(newContent);
      setSuggestions(newSuggestions);
    } catch (error) {
      console.error('Generation failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartQuiz = async () => {
    const topicToTest = scope === 'Topic Specific' ? selectedTopic : selectedChapter;
    if (!topicToTest || quiz) {
      setShowQuiz(true);
      return;
    }
    setIsLoading(true);
    try {
      const newQuiz = await generateMCQs(topicToTest);
      setQuiz(newQuiz);
      setShowQuiz(true);
    } catch (error) {
      console.error('Quiz generation failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitQuiz = () => {
    if (!quiz) return;
    let correct = 0;
    quiz.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctAnswer) {
        correct++;
      }
    });
    setQuizScore({ correct, total: quiz.length });
  };

  const downloadPDF = async () => {
    if (!pdfRef.current || !content) return;
    
    const element = pdfRef.current;
    
    // Create a temporary watermark overlay
    const watermark = document.createElement('div');
    watermark.innerText = 'Madhavi Prasad';
    watermark.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-45deg);
      font-size: 80px;
      color: #E2E8F0;
      opacity: 0.3;
      z-index: 9999;
      pointer-events: none;
      white-space: nowrap;
      font-weight: bold;
      user-select: none;
    `;
    element.style.position = 'relative';
    element.appendChild(watermark);

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#F8FAFC', // Consistent background
        logging: false,
        height: element.scrollHeight,
        windowHeight: element.scrollHeight
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      let heightLeft = imgHeight;
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Add subsequent pages if content is longer than one page
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`${content.title.replace(/\s+/g, '_')}_StudyGuide.pdf`);
    } catch (err) {
      console.error('PDF Generation Error:', err);
    } finally {
      // Remove watermark after capture
      if (element.contains(watermark)) {
        element.removeChild(watermark);
      }
    }
  };

  const selectSuggestedTopic = (suggestedTitle: string) => {
    if (scope === 'Topic Specific') {
      setSelectedTopic(suggestedTitle);
    } else {
      setSelectedChapter(suggestedTitle);
    }
  };

  // Common Card Style
  const cardBase = "bg-white bento-card rounded-[20px] border border-bento-border shadow-bento overflow-hidden flex flex-col p-5";
  const headerLabel = "text-[12px] font-semibold text-text-muted uppercase tracking-[0.05em] mb-4 flex items-center gap-2";

  return (
    <div className="min-h-screen bg-bento-bg text-text-main font-sans p-6">
      {/* Header */}
      <header className="max-w-7xl mx-auto flex justify-between items-center mb-6">
        <div className="text-2xl font-extrabold text-primary-indigo tracking-tighter">EDUQUEST.AI</div>
        <div className="text-[12px] font-semibold uppercase bg-[#EEF2FF] text-primary-indigo px-3 py-1 rounded-full border border-indigo-100">
          Faculty Dashboard
        </div>
      </header>

      <main className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_280px] gap-4 min-h-[600px]">
          
          {/* Sidebar Filters */}
          <aside className={cardBase}>
            <h3 className={headerLabel}>Selection Filter {isMenuLoading && <RefreshCcw className="w-3 h-3 animate-spin inline ml-1" />}</h3>
            
            <div className="space-y-4 flex-grow">
              <div>
                <label className="block text-[13px] font-semibold mb-1 text-gray-700">Grade Level</label>
                <select 
                  value={classLevel} 
                  onChange={(e) => setClassLevel(e.target.value as ClassLevel)}
                  className="w-full bg-gray-50 border border-bento-border rounded-lg text-sm p-2 focus:ring-2 focus:ring-primary-indigo outline-none"
                >
                  <option value="10th">10th Grade</option>
                  <option value="PUC I">PUC I (11th)</option>
                  <option value="PUC II">PUC II (12th)</option>
                  <option value="Both (PUC I & II)">Both (PUC 1 & 2)</option>
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-semibold mb-1 text-gray-700">Subject</label>
                <select 
                  value={subject} 
                  onChange={(e) => setSubject(e.target.value as Subject)}
                  className="w-full bg-gray-50 border border-bento-border rounded-lg text-sm p-2 focus:ring-2 focus:ring-primary-indigo outline-none"
                >
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Biology">Biology</option>
                  <option value="Science (General)">Science (General)</option>
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-semibold mb-1 text-gray-700">Exam Type</label>
                <div className="flex flex-wrap gap-1">
                  {(['Board', 'CET', 'NEET', 'JEE'] as ExamType[]).map((e) => (
                    <button
                      key={e}
                      onClick={() => setExam(e)}
                      className={`px-2 py-1 rounded-md border text-[11px] font-bold transition-all ${
                        exam === e 
                          ? 'bg-primary-indigo text-white border-primary-indigo' 
                          : 'bg-white border-bento-border text-text-muted hover:border-indigo-200'
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold mb-1 text-gray-700">Chapter</label>
                <select 
                  value={selectedChapter} 
                  onChange={(e) => setSelectedChapter(e.target.value)}
                  disabled={isMenuLoading || chapters.length === 0}
                  className="w-full bg-gray-50 border border-bento-border rounded-lg text-sm p-2 focus:ring-2 focus:ring-primary-indigo outline-none disabled:opacity-50"
                >
                  {chapters.length === 0 ? <option>Loading chapters...</option> : chapters.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-semibold mb-1 text-gray-700">Study Scope</label>
                <select 
                  value={scope} 
                  onChange={(e) => setScope(e.target.value as ScopeType)}
                  className="w-full bg-gray-50 border border-bento-border rounded-lg text-sm p-2 focus:ring-2 focus:ring-primary-indigo outline-none"
                >
                  <option value="Chapter">Full Chapter</option>
                  <option value="Topic Specific">Specific Topic</option>
                  <option value="Full Subject">Full Subject Summary</option>
                </select>
              </div>

              {scope === 'Topic Specific' && (
                <div>
                  <label className="block text-[13px] font-semibold mb-1 text-gray-700">Select Topic</label>
                  <select 
                    value={selectedTopic} 
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    disabled={isMenuLoading || subTopics.length === 0}
                    className="w-full bg-gray-50 border border-bento-border rounded-lg text-sm p-2 focus:ring-2 focus:ring-primary-indigo outline-none disabled:opacity-50"
                  >
                    {subTopics.length === 0 ? <option>Loading topics...</option> : subTopics.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              )}
            </div>

            <button 
              onClick={handleGenerate}
              disabled={isLoading}
              className="mt-6 w-full bg-text-main text-white font-bold py-3.5 rounded-xl hover:bg-gray-800 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? <RefreshCcw className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
              Generate Formulas
            </button>
          </aside>

          {/* Main Content Area */}
          <section className={`${cardBase} lg:col-span-1 min-h-[500px]`}>
            {!content && !isLoading && (
              <div className="flex-grow flex flex-col items-center justify-center text-center p-10">
                <div className="bg-[#EEF2FF] p-6 rounded-full mb-6">
                  <Lightbulb className="w-12 h-12 text-primary-indigo" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Ready to Study?</h2>
                <p className="text-text-muted max-w-sm">Use the filters on the left to generate your custom study guide and formulas.</p>
              </div>
            )}

            {isLoading && (
              <div className="flex-grow space-y-6">
                <div className="h-40 bg-gray-100 animate-pulse rounded-2xl" />
                <div className="grid grid-cols-2 gap-4">
                  <div className="h-40 bg-gray-100 animate-pulse rounded-2xl" />
                  <div className="h-40 bg-gray-100 animate-pulse rounded-2xl" />
                </div>
              </div>
            )}

            {content && !isLoading && !showQuiz && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col h-full"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-4">
                  <h3 className={headerLabel}>Study Guide & Formulas</h3>
                  <div className="relative w-full md:w-64">
                    <input 
                      type="text"
                      placeholder="Search content..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-gray-50 border border-bento-border rounded-full text-[12px] px-4 py-2 pl-9 focus:ring-2 focus:ring-primary-indigo outline-none"
                    />
                    <BookOpen className="absolute left-3 top-2.5 text-gray-400 w-3.5 h-3.5" />
                  </div>
                </div>
                
                <div ref={contentRef} className="flex-grow bg-[#F8FAFC] rounded-[12px] border border-dashed border-[#CBD5E1] p-6 mb-6 overflow-y-auto custom-scrollbar">
                  <div ref={pdfRef} className="p-1">
                    <div className="text-xl font-bold text-primary-indigo mb-2">{content.title}</div>
                    
                    {(!searchQuery || content.synopsis.toLowerCase().includes(searchQuery.toLowerCase())) && (
                      <div className="mb-6 pb-6 border-b border-gray-100">
                        <div className="text-[11px] font-bold text-[#818CF8] uppercase tracking-widest mb-1">Synopsis</div>
                        <p className="text-[13px] font-medium text-gray-800 leading-relaxed italic">
                          {content.synopsis}
                        </p>
                      </div>
                    )}

                    {(!searchQuery || content.summary.toLowerCase().includes(searchQuery.toLowerCase())) && (
                      <div className="mb-8">
                        <div className="text-[11px] font-bold text-[#818CF8] uppercase tracking-widest mb-2">Core Concept</div>
                        <p className="text-[13px] leading-relaxed text-text-muted italic">
                          {content.summary}
                        </p>
                      </div>
                    )}

                    {content.highlights && content.highlights.length > 0 && (
                      <div className="mb-8 p-4 bg-[#FFFBEB] rounded-xl border border-amber-100">
                        <div className="text-[11px] font-bold text-[#D97706] uppercase tracking-widest mb-3 flex items-center gap-2">
                          <Lightbulb className="w-3.5 h-3.5" />
                          Key Highlights
                        </div>
                        <div className="space-y-2">
                          {content.highlights.filter(h => !searchQuery || h.toLowerCase().includes(searchQuery.toLowerCase())).map((h, i) => (
                            <div key={i} className="flex items-start gap-2 text-[12px] text-amber-900 font-medium">
                              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                              {h}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {content.definitions.length > 0 && (
                      <div className="mb-8">
                        <div className="text-[11px] font-bold text-[#818CF8] uppercase tracking-widest mb-3">Key Definitions</div>
                        <div className="grid grid-cols-1 gap-3">
                          {content.definitions.filter(d => !searchQuery || d.term.toLowerCase().includes(searchQuery.toLowerCase()) || d.meaning.toLowerCase().includes(searchQuery.toLowerCase())).map((d, i) => (
                            <div key={i} className="bg-white p-3 rounded-lg border border-gray-100 flex flex-col gap-1">
                              <span className="text-[13px] font-bold text-gray-900">{d.term}</span>
                              <span className="text-[12px] text-text-muted">{d.meaning}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="text-[11px] font-bold text-[#818CF8] uppercase tracking-widest mb-4">Formula Bank</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 auto-rows-auto">
                      {content.formulas.filter(f => !searchQuery || f.name.toLowerCase().includes(searchQuery.toLowerCase()) || f.formula.toLowerCase().includes(searchQuery.toLowerCase()) || f.description.toLowerCase().includes(searchQuery.toLowerCase())).map((f, i) => (
                        <div key={i} className="p-5 bg-white rounded-xl border border-bento-border group hover:border-indigo-300 transition-colors shadow-sm">
                          <div className="text-[14px] font-bold text-gray-900 mb-2">{f.name}</div>
                          
                          <div className="my-4 p-4 bg-[#EEF2FF] rounded-lg border border-indigo-100 flex items-center justify-center">
                            <div className="text-[20px] font-medium text-primary-indigo text-center italic font-serif tracking-wide">{f.formula}</div>
                          </div>

                          <p className="text-[11px] text-text-muted">{f.description}</p>
                        </div>
                      ))}
                    </div>

                    {content.importantNotes.length > 0 && (
                      <div className="mt-8 pt-8 border-t border-gray-200">
                        <div className="text-[11px] font-bold text-[#818CF8] uppercase tracking-widest mb-4">Exam Specific Insight</div>
                        <div className="grid grid-cols-1 gap-2">
                          {content.importantNotes.filter(n => !searchQuery || n.toLowerCase().includes(searchQuery.toLowerCase())).map((note, i) => (
                            <div key={i} className="flex items-center gap-2 text-[12px] text-gray-600 bg-white p-2 rounded-lg border border-gray-100">
                              <CheckCircle2 className="w-4 h-4 text-secondary-green shrink-0" />
                              {note}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <button 
                  onClick={downloadPDF}
                  className="w-full bg-primary-indigo text-white font-bold py-3.5 rounded-xl hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Download Formal PDF Guide
                </button>
              </motion.div>
            )}

            {/* Quiz View in Main Content Area if active */}
            {showQuiz && quiz && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col h-full">
                <div className="flex items-center justify-between mb-6">
                  <h3 className={headerLabel}>Quick Practice MCQ</h3>
                  <button onClick={() => setShowQuiz(false)} className="text-[12px] font-bold text-primary-indigo hover:underline">
                    Back to Content
                  </button>
                </div>
                
                <div className="flex-grow space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                  {quiz.slice(0, visibleQuizCount).map((q, qIdx) => (
                    <div key={qIdx} className="bg-[#FFFBEB] border border-[#FEF3C7] rounded-[12px] p-5">
                      <p className="text-[13px] font-semibold mb-4 text-gray-900">
                        <span className="text-accent-amber">Q{qIdx+1}:</span> {q.question}
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = selectedAnswers[qIdx] === opt;
                          const isCorrect = opt === q.correctAnswer;
                          const isSubmitted = quizScore !== null;
                          
                          let bg = "bg-white hover:bg-[#FEF9C3]";
                          if (isSelected) bg = "bg-amber-100 border-accent-amber";
                          if (isSubmitted) {
                            if (isCorrect) bg = "bg-emerald-100 border-emerald-500 text-emerald-700";
                            else if (isSelected) bg = "bg-rose-100 border-rose-500 text-rose-700";
                          }

                          return (
                            <button
                              key={oIdx}
                              disabled={isSubmitted}
                              onClick={() => setSelectedAnswers(prev => ({ ...prev, [qIdx]: opt }))}
                              className={`w-full text-left text-[12px] p-3 border border-[#FDE68A] rounded-lg transition-all ${bg}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizScore !== null && (
                        <div className="mt-3 text-[11px] text-gray-600 bg-white/50 p-2 rounded-lg italic">
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  ))}

                  {visibleQuizCount < quiz.length && !quizScore && (
                    <button 
                      onClick={() => setVisibleQuizCount(prev => prev + 3)}
                      className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-amber-200 rounded-xl text-amber-600 font-bold text-[12px] hover:bg-amber-50 transition-colors"
                    >
                      <ListTodo className="w-4 h-4" />
                      Show More Questions
                    </button>
                  )}
                </div>

                {!quizScore ? (
                  <button 
                    onClick={handleSubmitQuiz}
                    disabled={Object.keys(selectedAnswers).length < quiz.length}
                    className="mt-6 w-full bg-accent-amber text-white font-bold py-3.5 rounded-xl hover:bg-amber-600 transition-all disabled:opacity-50"
                  >
                    Submit Answers
                  </button>
                ) : (
                  <div className="mt-6 flex items-center justify-between p-4 bg-[#EEF2FF] border border-indigo-100 rounded-xl">
                    <div className="font-bold text-primary-indigo">Score: {quizScore.correct}/{quizScore.total}</div>
                    <button onClick={() => { setQuizScore(null); setSelectedAnswers({}); setShowQuiz(false); }} className="text-[12px] font-bold underline">
                      Retake Quiz
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </section>

          {/* Right Column Bento Cards */}
          <div className="space-y-4">
            {/* Suggested Topics Card */}
            <section className={cardBase}>
              <h3 className={headerLabel}>Next Recommended</h3>
              <div className="flex-grow space-y-1">
                {!suggestions && <div className="text-[12px] text-text-muted italic py-10 text-center">Enter a topic to see recommendations</div>}
                {suggestions?.map((s, i) => (
                  <button 
                    key={i}
                    onClick={() => selectSuggestedTopic(s.title)}
                    className="w-full text-left py-3 border-b border-bento-border last:border-0 group"
                  >
                    <div className="flex justify-between items-start mb-1">
                      <p className="text-[13px] font-bold group-hover:text-primary-indigo transition-colors">{s.title}</p>
                      <span className="text-[11px] bg-[#ECFDF5] text-[#065F46] px-2 py-0.5 rounded uppercase font-bold tracking-tighter">
                        Next
                      </span>
                    </div>
                    <p className="text-[11px] text-text-muted line-clamp-1">{s.description}</p>
                  </button>
                ))}
              </div>
            </section>

            {/* Action/Quiz Card */}
            <section className={`${cardBase} bg-primary-indigo text-white border-0`}>
              <h3 className="text-[12px] font-semibold text-indigo-200 uppercase tracking-[0.05em] mb-4">Quick Practice</h3>
              <div className="flex-grow">
                <p className="text-[14px] font-bold mb-2">Master the Concepts</p>
                <p className="text-[12px] text-indigo-100 leading-tight">Generate a structured mock test with 5 high-weightage questions.</p>
              </div>
              <button 
                onClick={handleStartQuiz}
                disabled={isLoading || !content}
                className="mt-6 w-full bg-white text-primary-indigo font-bold py-3 rounded-xl hover:bg-indigo-50 transition-all disabled:opacity-50"
              >
                Launch Mock IQ
              </button>
            </section>
          </div>
        </div>
      </main>
      
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 10px; }
      `}</style>
    </div>
  );
}
