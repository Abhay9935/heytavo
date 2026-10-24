import { academyCourses } from '../data/academy/learningCatalog';
import { practiceProblems } from '../data/academy/practiceCatalog';
import type { CourseProgressRecord, PracticeProgressRecord } from '../firebase/academyService';

export const skillDefinitions = [
  { name:'Python', courseTerms:['python'], problemTerms:['python'], languages:['python'] },
  { name:'JavaScript', courseTerms:['javascript'], problemTerms:['javascript','web'], languages:['javascript','typescript'] },
  { name:'React', courseTerms:['react','frontend'], problemTerms:['react','frontend'], languages:['javascript','typescript'] },
  { name:'Node.js', courseTerms:['node','express','backend'], problemTerms:['node','api','backend'], languages:['javascript','typescript'] },
  { name:'SQL', courseTerms:['sql','database'], problemTerms:['sql','database'], languages:['sql'] },
  { name:'Git', courseTerms:['git','github'], problemTerms:['git'], languages:[] },
  { name:'DSA', courseTerms:['data structures','algorithms','dsa'], problemTerms:['array','hash','tree','graph','binary search','dynamic programming','stack','queue','heap'], languages:[] },
  { name:'AI', courseTerms:['ai','gemini','generative'], problemTerms:['ai','gemini','prompt'], languages:[] },
  { name:'Cloud', courseTerms:['firebase','deployment','devops','cloud'], problemTerms:['firebase','deployment','cloud'], languages:[] },
  { name:'Security', courseTerms:['security','cybersecurity'], problemTerms:['security','auth'], languages:[] },
  { name:'Testing', courseTerms:['testing','devops'], problemTerms:['testing','debugging'], languages:[] },
  { name:'Frontend', courseTerms:['frontend','html','css','react','javascript'], problemTerms:['frontend','html','css','web'], languages:['javascript','typescript'] },
  { name:'Backend', courseTerms:['backend','node','express','rest','firebase'], problemTerms:['backend','api','database'], languages:['javascript','typescript','python'] },
] as const;

function includesAny(text: string, terms: readonly string[]) {
  const normalized = text.toLowerCase();
  return terms.some((term) => normalized.includes(term));
}

export function buildSkillInsights(
  courseProgress: Record<string, CourseProgressRecord>,
  practiceProgress: Record<string, PracticeProgressRecord>,
) {
  return skillDefinitions.map((definition) => {
    const courses = academyCourses.filter((course) => includesAny(`${course.title} ${course.category} ${course.description}`, definition.courseTerms));
    const lessonKeys = courses.flatMap((course) => course.lessons.map((lesson) => ({ key:`${course.id}:${lesson.id}`, courseId:course.id, lessonId:lesson.id, lessonTitle:lesson.title, courseTitle:course.title })));
    const relevantProblems = practiceProblems.filter((problem) => {
      const topicText = `${problem.title} ${problem.topics.join(' ')}`;
      return includesAny(topicText, definition.problemTerms) || definition.languages.some((language) => problem.supportedLanguages.includes(language as any));
    });

    const completedLessons = lessonKeys.filter((lesson) => courseProgress[lesson.key]?.completed).length;
    const attemptedProblems = relevantProblems.filter((problem) => {
      const status = practiceProgress[problem.id]?.status;
      return status === 'attempted' || status === 'solved';
    }).length;
    const lessonWeightTotal = lessonKeys.length;
    const practiceWeightTotal = Math.min(12, relevantProblems.length);
    const evidenceTotal = lessonWeightTotal + practiceWeightTotal;
    const evidenceDone = completedLessons + Math.min(12, attemptedProblems);
    const score = evidenceTotal ? Math.round((evidenceDone / evidenceTotal) * 100) : 0;

    const nextLesson = lessonKeys.find((lesson) => !courseProgress[lesson.key]?.completed);
    const nextProblem = relevantProblems.find((problem) => {
      const status = practiceProgress[problem.id]?.status;
      return !status || status === 'unseen';
    });

    return {
      name: definition.name,
      score,
      completedLessons,
      totalLessons: lessonKeys.length,
      attemptedProblems,
      totalProblems: relevantProblems.length,
      nextLesson,
      nextProblem,
      evidenceTotal,
      evidenceDone,
    };
  });
}
