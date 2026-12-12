/** Account-owned foreground learning intervals. All timestamps are UTC ISO strings. */
export const STUDY_MODULES = [
  "vocabulary",
  "grammar",
  "idioms",
  "characters",
  "exams",
  "practice",
  "writing",
  "collections",
] as const;
export type StudyModule = (typeof STUDY_MODULES)[number];
export const STUDY_MODULE_LABELS: Record<StudyModule, string> = {
  vocabulary: "词汇",
  grammar: "语法",
  idioms: "成语",
  characters: "汉字",
  exams: "考试指南",
  practice: "分项练习",
  writing: "写作",
  collections: "笔记与收藏",
};
export type LearningInterval = {
  /** Transport-only reset generation; omitted from portable history backups. */
  generation?: number;
  id: string;
  module: StudyModule;
  level: 4 | 5 | 6 | null;
  startedAt: string;
  endedAt: string;
};
export type StudyTimeOverview = {
  userId: string;
  timeZone: string;
  days: { date: string; seconds: number }[];
  todaySeconds: number;
  totalSeconds: number;
  modules: { module: StudyModule; seconds: number }[];
  recent: (LearningInterval & { seconds: number })[];
  totalSessions: number;
};
export type LearningTimeBackup = { version: 1; intervals: LearningInterval[] };
