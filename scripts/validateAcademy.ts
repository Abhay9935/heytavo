import { academyCourses } from '../src/data/academy/learningCatalog';
import { practiceProblems } from '../src/data/academy/practiceCatalog';

const failures:string[]=[];
const assert=(condition:unknown,message:string)=>{if(!condition)failures.push(message);};

const courseIds=new Set<string>();
const lessonIds=new Set<string>();
for(const course of academyCourses){
  assert(!courseIds.has(course.id),`Duplicate course id: ${course.id}`); courseIds.add(course.id);
  assert(course.title.trim().length>2,`Course ${course.id} missing title`);
  assert(course.description.trim().length>20,`Course ${course.id} description too short`);
  assert(course.lessons.length>0,`Course ${course.id} has no lessons`);
  for(const lesson of course.lessons){
    assert(!lessonIds.has(lesson.id),`Duplicate lesson id: ${lesson.id}`); lessonIds.add(lesson.id);
    assert(lesson.whatYouLearn.length>=2,`${lesson.id}: needs at least 2 learning objectives`);
    assert(lesson.whyItMatters.length>30,`${lesson.id}: whyItMatters too short`);
    assert(lesson.simpleExplanation.length>40,`${lesson.id}: explanation too short`);
    assert(lesson.analogy.length>20,`${lesson.id}: analogy too short`);
    assert(lesson.code.trim().length>10,`${lesson.id}: code missing`);
    assert(lesson.expectedOutput.trim().length>0,`${lesson.id}: expected output missing`);
    assert(lesson.lineByLine.length>=2,`${lesson.id}: line-by-line explanation incomplete`);
    assert(lesson.tryIt.length>15,`${lesson.id}: try-it task missing`);
    assert(lesson.hint.length>5,`${lesson.id}: hint missing`);
    assert(lesson.solution.length>5,`${lesson.id}: solution missing`);
    assert(lesson.commonMistakes.length>=2,`${lesson.id}: common mistakes incomplete`);
    assert(lesson.practiceQuestions.length>=2,`${lesson.id}: practice questions incomplete`);
    assert(lesson.quiz.length>=1 && lesson.quiz[0].options.length>=2,`${lesson.id}: quiz incomplete`);
    assert(lesson.miniChallenge.length>15,`${lesson.id}: mini challenge missing`);
    assert(lesson.summary.length>=2,`${lesson.id}: summary incomplete`);
    assert(lesson.references.length>=1 && lesson.references.every((r)=>r.url.startsWith('https://')),`${lesson.id}: authoritative reference missing`);
  }
}

const ids=new Set<string>();
const slugs=new Set<string>();
for(const p of practiceProblems){
  assert(!ids.has(p.id),`Duplicate problem id: ${p.id}`); ids.add(p.id);
  assert(!slugs.has(p.slug),`Duplicate problem slug: ${p.slug}`); slugs.add(p.slug);
  assert(/^DM\d{4}$/.test(p.id),`${p.id}: invalid id format`);
  assert(p.title.length>3,`${p.id}: title missing`);
  assert(p.description.length>35,`${p.id}: description too short`);
  assert(p.topics.length>=1,`${p.id}: topics missing`);
  assert(p.constraints.length>=1,`${p.id}: constraints missing`);
  assert(p.inputFormat.length>3 && p.outputFormat.length>3,`${p.id}: IO format missing`);
  assert(p.examples.length>=1,`${p.id}: example missing`);
  assert(p.hints.length>=2,`${p.id}: progressive hints incomplete`);
  assert(p.solutionExplanation.length>20,`${p.id}: solution explanation too short`);
  assert(p.timeComplexity.length>0 && p.spaceComplexity.length>0,`${p.id}: complexity missing`);
  assert(p.hiddenTestCount>=1 || (p.executionMode==='stdio' && p.hiddenTestCount===0),`${p.id}: hidden test count missing`);
  assert(p.supportedLanguages.length>=1,`${p.id}: supported languages missing`);
  if(p.runnableLanguages.includes('javascript')){
    assert(p.publicTests.length>=2,`${p.id}: runnable JavaScript problem needs at least 2 public tests`);
    assert(Boolean(p.starterCode.javascript?.includes(`function ${p.entryFunction}`)),`${p.id}: JavaScript starter entry function mismatch`);
  }
  if(p.supportedLanguages.includes('sql')) assert(p.runnableLanguages.length===0,`${p.id}: SQL must not be marked runnable without isolated SQL judge`);
}

if(failures.length){
  console.error(`Academy validation failed with ${failures.length} issue(s):`);
  failures.forEach((f)=>console.error(`- ${f}`));
  process.exit(1);
}

console.log(`Academy validation passed: ${academyCourses.length} courses, ${lessonIds.size} lessons, ${practiceProblems.length} original practice problems.`);
console.log('Execution note: JavaScript Run uses browser-worker visible samples. Native Run/Submit require a separately isolated provider; a missing runner never produces fake verdicts.');
