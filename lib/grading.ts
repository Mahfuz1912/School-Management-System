export interface GradeRuleInput {
  letter: string;
  minMarks: number;
  maxMarks: number;
  gpaPoints: number | null;
}

export interface GradeSystemInput {
  id?: string;
  type: string;
  rules: GradeRuleInput[];
}

export const FALLBACK_GRADE_RULES: GradeRuleInput[] = [
  { letter: "A+", minMarks: 80, maxMarks: 100, gpaPoints: 5.0 },
  { letter: "A", minMarks: 70, maxMarks: 79.99, gpaPoints: 4.0 },
  { letter: "A-", minMarks: 60, maxMarks: 69.99, gpaPoints: 3.5 },
  { letter: "B", minMarks: 50, maxMarks: 59.99, gpaPoints: 3.0 },
  { letter: "C", minMarks: 40, maxMarks: 49.99, gpaPoints: 2.0 },
  { letter: "D", minMarks: 33, maxMarks: 39.99, gpaPoints: 1.0 },
  { letter: "F", minMarks: 0, maxMarks: 32.99, gpaPoints: 0.0 },
];

export function selectPreferredGradeSystem(
  systems: GradeSystemInput[],
): GradeSystemInput {
  const priority = ["GPA", "CGPA", "TOTAL_MARK"];
  for (const type of priority) {
    const found = systems.find((s) => s.type === type && s.rules.length > 0);
    if (found) return found;
  }
  const anySystem = systems.find((s) => s.rules.length > 0);
  return anySystem ?? { type: "GPA", rules: FALLBACK_GRADE_RULES };
}

export function resolveGrade(
  percentage: number,
  rules: GradeRuleInput[],
): { letter: string; gpaPoints: number | null } {
  const activeRules = rules.length > 0 ? rules : FALLBACK_GRADE_RULES;
  const sorted = [...activeRules].sort((a, b) => b.minMarks - a.minMarks);

  for (const rule of sorted) {
    if (percentage >= rule.minMarks) {
      return { letter: rule.letter, gpaPoints: rule.gpaPoints };
    }
  }

  const lowest = sorted[sorted.length - 1];
  return {
    letter: lowest?.letter ?? "F",
    gpaPoints: lowest?.gpaPoints ?? 0,
  };
}

export function summarizeExamSubjects<
  T extends { marksObtained: number; totalMarks: number },
>(subjects: T[], system: GradeSystemInput) {
  let totalObtained = 0;
  let totalPossible = 0;
  let anyFail = false;
  let gpaSum = 0;
  let gpaCount = 0;

  const gradedSubjects = subjects.map((sub) => {
    const pct =
      sub.totalMarks > 0
        ? Math.round((sub.marksObtained / sub.totalMarks) * 10000) / 100
        : 0;
    const { letter, gpaPoints } = resolveGrade(pct, system.rules);

    totalObtained += sub.marksObtained;
    totalPossible += sub.totalMarks;

    if (letter.toUpperCase() === "F") {
      anyFail = true;
    }
    if (gpaPoints !== null && gpaPoints !== undefined) {
      gpaSum += gpaPoints;
      gpaCount += 1;
    }

    return {
      ...sub,
      percentage: pct,
      grade: letter,
      gpaPoints,
    };
  });

  const overallPercentage =
    totalPossible > 0
      ? Math.round((totalObtained / totalPossible) * 10000) / 100
      : 0;

  let overallGrade: string;
  let overallGpa: number | null = null;

  if (subjects.length === 0) {
    overallGrade = "—";
    overallGpa = null;
  } else if (anyFail) {
    overallGrade = "F";
    overallGpa = system.type === "TOTAL_MARK" ? null : 0;
  } else {
    const resolved = resolveGrade(overallPercentage, system.rules);
    overallGrade = resolved.letter;
    if (system.type !== "TOTAL_MARK" && gpaCount > 0) {
      overallGpa = Math.round((gpaSum / gpaCount) * 100) / 100;
      // Match letter grade to GPA if rules have gpaPoints
      const gpaRules = system.rules
        .filter((r) => r.gpaPoints !== null)
        .sort((a, b) => (b.gpaPoints ?? 0) - (a.gpaPoints ?? 0));
      const matchedByGpa = gpaRules.find(
        (r) => overallGpa !== null && overallGpa >= (r.gpaPoints ?? 0),
      );
      if (matchedByGpa) {
        overallGrade = matchedByGpa.letter;
      }
    }
  }

  return {
    subjects: gradedSubjects,
    totalObtained,
    totalPossible,
    overallPercentage,
    overallGrade,
    overallGpa,
    passed: subjects.length > 0 && !anyFail,
    gradeSystemType: system.type,
  };
}
