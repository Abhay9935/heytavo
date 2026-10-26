export type PracticeDifficulty = 'Easy' | 'Medium' | 'Hard';
export type PracticeLanguage = 'javascript' | 'python' | 'typescript' | 'java' | 'c' | 'cpp' | 'sql';

export interface PracticeTestCase {
  input: unknown[];
  expected: unknown;
  label?: string;
}

export interface PracticeProblem {
  competitive?: {platform:'codeforces';contestId:number;problemIndex:string};
  id: string;
  title: string;
  slug: string;
  description: string;
  difficulty: PracticeDifficulty;
  topics: string[];
  constraints: string[];
  inputFormat: string;
  outputFormat: string;
  entryFunction: string;
  examples: Array<{ input: string; output: string; explanation: string }>;
  explanation: string;
  starterCode: Partial<Record<PracticeLanguage, string>>;
  supportedLanguages: PracticeLanguage[];
  runnableLanguages: PracticeLanguage[];
  publicTests: PracticeTestCase[];
  hiddenTestCount: number;
  hints: string[];
  solutionExplanation: string;
  timeComplexity: string;
  spaceComplexity: string;
  relatedProblems: string[];
  createdAt: string;
  status: 'published' | 'draft';
  executionMode?: 'function' | 'stdio';
  stdinTests?: Array<{stdin:string;expectedStdout:string;label?:string}>;
  currentLesson?: string;
  nativeExecution?: Partial<Record<'c'|'cpp', {executionMode:'stdio';stdinTests:Array<{stdin:string;expectedStdout:string;label?:string}>}>>;
}

export interface AcademyLesson {
  moduleId?: string;
  language?: PracticeLanguage;
  practiceTopic?: string;
  sampleInput?: string;
  detailedExplanation?: string[];
  importantNotes?: string[];
  realWorldUseCase?: string;
  interviewQuestions?: string[];
  id: string;
  title: string;
  whatYouLearn: string[];
  whyItMatters: string;
  simpleExplanation: string;
  analogy: string;
  syntax?: string;
  exampleTitle: string;
  code: string;
  expectedOutput: string;
  lineByLine: string[];
  tryIt: string;
  hint: string;
  solution: string;
  commonMistakes: string[];
  practiceQuestions: string[];
  quiz: Array<{ question: string; options: string[]; answer: number; explanation: string }>;
  miniChallenge: string;
  summary: string[];
  references: Array<{ label: string; url: string }>;
}

export interface AcademyCourse {
  id: string;
  title: string;
  description: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  category: string;
  lessons: AcademyLesson[];
  modules?: Array<{id:string;title:string;topics:string[]}>;
  sources?: import('./resources').LearningResource[];
}
