export type Level = 4 | 5 | 6;
export type Scope = "base" | "cumulative";
export type Mastery = "learning" | "mastered";
export type Example = {
  zh: string;
  en: string;
  th: string;
  focus?: string[];
  source?: unknown;
  translationSources?: Record<string, unknown>;
};
export type SourceRef = {
  id?: string;
  pdfPage?: number;
  printedPage?: number;
  [key: string]: unknown;
};
export type Vocabulary = {
  id: string;
  sourceNumber: number;
  level: number;
  word: string;
  pinyin: string;
  pos: string;
  zh: string;
  en: string;
  th: string;
  topic: string;
  collocations: string[];
  examples: Example[];
  grammarIds: string[];
  relatedIds: string[];
  source: SourceRef;
  enSource?: unknown;
  quality?: { status: string; issues: string[] };
};
export type VocabularySummary = Pick<
  Vocabulary,
  | "id"
  | "sourceNumber"
  | "level"
  | "word"
  | "pinyin"
  | "pos"
  | "topic"
  | "zh"
  | "en"
  | "th"
>;
export type GrammarPoint = {
  id: string;
  topicId: string;
  level: number;
  sourceForm: string;
  title: string;
  pattern: string;
  zh: string;
  en: string;
  th: string;
  examples: Example[];
  source: SourceRef;
  quality?: { status: string; issues: string[] };
};
export type Grammar = {
  originalTopicId?: string;
  vocabularyIds?: string[];
  id: string;
  level: number;
  category: string;
  title: string;
  pattern: string;
  zh: string;
  en: string;
  th: string;
  examples: Example[];
  commonErrors: { wrong: string; correct: string; explanation: string }[];
  compare?: string;
  relatedIds?: string[];
  source: SourceRef;
  sourceItems?: string[];
  quality?: { status: string; issues: string[] };
  points?: GrammarPoint[];
};
export type GrammarSummary = Pick<
  Grammar,
  "id" | "level" | "category" | "title" | "pattern" | "source"
> & { pointCount: number; exampleCount: number; pointTitles: string[] };
export type Idiom = {
  id: string;
  term: string;
  expressionType: "成语" | "惯用语" | "谚语";
  pinyin: string;
  category: string;
  tone: string;
  definition: string;
  definitionEn: string;
  definitionTh: string;
  usage: string;
  caution: string;
  collocations: string[];
  aliases: string[];
  examples: {
    text: string;
    scene: string;
    explanation: string;
    en: string;
    th: string;
  }[];
  sources: { id: string; relation: string; locator?: string }[];
  vocabularyIds: string[];
  order: number;
};
export type IdiomSummary = Pick<
  Idiom,
  "id" | "term" | "pinyin" | "category" | "definition" | "order"
>;
export type CharacterEntry = {
  id: string;
  char: string;
  kind: "read" | "write";
  level: number;
  pinyin: string[];
  words: string[];
  source: SourceRef;
};
export type Question = {
  id: string;
  level: number;
  type: string;
  prompt: string;
  options: string[];
  answer: number | number[];
  explanation: string;
  relatedIds: string[];
  sourceKind: "original" | "official-sample" | "adapted-sample";
  passage?: string;
  image?: string;
  audio?: string;
  optionExplanations?: string[];
  skill?: string;
};
export type QuestionSummary = Pick<
  Question,
  "id" | "level" | "type" | "sourceKind" | "relatedIds" | "skill"
>;
export type PracticeSession = {
  id: string;
  level: number;
  questionIds: string[];
  index: number;
  answers: Record<string, number | number[]>;
  attemptIds: Record<string, string>;
  answerAt?: Record<string, string>;
  positionAt?: string;
  timed: boolean;
  elapsed: number;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
};
export type WritingTask = {
  id: string;
  title: string;
  prompt: string;
  minChars: number;
  outline: string[];
  checklist: string[];
  image?: string;
  imageAlt?: string;
  referenceAnswer?: string;
  suggestedMinutes?: number;
};
export type ExamPartGuide = {
  id: string;
  range: string;
  sourcePage: number;
  focus: string;
  steps: string[];
  pitfalls: string[];
  sample?: {
    label: string;
    text?: string;
    prompt: string;
    options?: string[];
    answer: string;
    explanation: string;
  };
  writingTaskId?: string;
  practiceIds?: string[];
};
export type Exam = {
  level: number;
  title: string;
  totalQuestions: number;
  totalMinutes: number;
  sections: {
    name: string;
    count: number;
    minutes: number;
    parts: {
      name: string;
      count: number;
      description: string;
      tips?: string[];
      guide?: ExamPartGuide;
    }[];
  }[];
  writingTasks: WritingTask[];
  tips: string[];
  source: SourceRef;
  oral?: Record<string, unknown>;
  guideVersion?: string;
};
export type LocalRecord = {
  mastery: Mastery;
  favorite: boolean;
  note: string;
  updatedAt: string;
};
export type Attempt = {
  id: string;
  questionId: string;
  level: number;
  type: string;
  answer: number | number[];
  correct: boolean;
  at: string;
  resolved?: boolean;
  note?: string;
};
export type Draft = {
  text: string;
  updatedAt: string;
  taskId: string;
  level: number;
  elapsed: number;
};
export type StudySession = {
  ids: string[];
  index: number;
  mode: string;
  updatedAt: string;
  level: number;
};
export type Settings = {
  level: Level;
  scope: Scope;
  pinyin: boolean;
  en: boolean;
  th: boolean;
  dailyGoal: number;
};
export type Activity = {
  id: string;
  at: string;
  kind: string;
  contentId: string;
  level: number;
};
export type ProgressDocument = {
  schemaVersion: 1;
  catalogVersion: string;
  exportedAt: string;
  records: Record<string, LocalRecord>;
  attempts: Attempt[];
  drafts: Record<string, Draft>;
  settings: Settings;
  sessions: Record<string, StudySession>;
  activities: Activity[];
  practiceSessions?: Record<string, PracticeSession>;
};
export type CatalogSummary = {
  vocabulary: {
    level: number;
    count: number;
    zh: number;
    en: number;
    th: number;
    withExamples: number;
    complete: number;
  }[];
  grammar: { level: number; count: number; complete: number }[];
  characters: { level: number; kind: string; count: number }[];
  questions: { level: number; count: number }[];
  sources: Record<string, unknown>[];
  catalogVersion: string;
};
