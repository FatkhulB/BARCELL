export type ArgSeparator = "," | ";";
export type OsKeymap = "win" | "mac";
export type StudioLearningMode = "tutorial" | "challenge";
export type SkillTierLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface LearnerProfile {
  onboardingCompleted: boolean;
  selectedTier: SkillTierLevel;
  preferredMode: StudioLearningMode;
  updatedAt?: string;
}

export interface MissionBranchVariant {
  branchId: string;
  parentMissionId: string;
  branchIndex: number; // 1 = Dasar, 2 = Variasi, 3 = Kompleks, 4+ = Dinamis
  difficultyLabel: "Dasar Subbab" | "Variasi Kasus" | "Kompleks & Lanjutan" | "Latihan Dinamis";
  complexityNoteId: string;
  isDynamic?: boolean;
  mission: MissionDefinition;
}

export interface FormulaTokenExplanation {
  token: string;
  roleId: string;
  example?: string;
}

export interface TutorialStepPlan {
  id: string;
  stepNumber: number;
  totalSteps: number;
  kind: "type_formula" | "autofill" | "clear_cell";
  sheetName: string;
  targetCell: string;
  colLabel: string;
  rowNumber: number;
  autofillRange?: string;
  expectedCanonical: string;
  expectedLocalized: string;
  actionHeadlineId: string;
  whyOperationId: string;
  mathEquationDisplay: string;
  workedExampleId: string;
  tokenExplanations: FormulaTokenExplanation[];
  executionStepsId: string[];
  pitfallWarningId: string;
  realWorldUseCaseId: string;
  isCompleted: boolean;
}

export interface ShadowOverlayState {
  status: "empty" | "matching" | "complete" | "diverged";
  expectedLocalized: string;
  matchedPrefix: string;
  remainingGhost: string;
  progressPct: number;
  nextCharHint: string;
}

export type CellFormat = "general" | "currency_idr" | "percent" | "number" | "date";
export type CellValue = string | number | boolean | null;

export interface CellSpec {
  raw: CellValue;
  format?: CellFormat;
  bold?: boolean;
  align?: "left" | "center" | "right";
  header?: boolean;
  readOnly?: boolean;
  note?: string;
}

export interface SheetSnapshot {
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, CellSpec>;
  colWidths?: Record<number, number>;
}

export interface WorkbookSnapshot {
  activeSheet: string;
  sheets: SheetSnapshot[];
}

export interface EvaluatedCell {
  address: string;
  raw: CellValue;
  value: CellValue;
  displayValue: string;
  isFormula: boolean;
  isError: boolean;
  errorCode?: string;
  spilledFrom?: string;
  format?: CellFormat;
  bold?: boolean;
  align?: "left" | "center" | "right";
  header?: boolean;
  readOnly?: boolean;
  note?: string;
}

export interface SpillRangeMeta {
  origin: string;
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
  rows: number;
  cols: number;
}

export interface EvaluatedSheet {
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, EvaluatedCell>;
  spillRanges: Record<string, SpillRangeMeta>;
}

export interface EvaluatedWorkbook {
  activeSheet: string;
  sheets: Record<string, EvaluatedSheet>;
  sheetOrder: string[];
}

export interface FormulaReferenceSpan {
  ref: string;
  sheet: string;
  start: string;
  end: string;
  spanStart: number;
  spanEnd: number;
  slot: 1 | 2 | 3 | 4 | 5 | 6;
}

export type XRayEvaluatedValue =
  | { kind: "scalar"; value: CellValue }
  | { kind: "array"; rows: number; cols: number; preview5x5: CellValue[][] }
  | { kind: "error"; code: string; explanationId: string };

export interface XRayStepNode {
  nodeId: string;
  orderIndex: number;
  expression: string;
  spanInFormula: [number, number];
  referencedRanges: Array<{
    sheet: string;
    range: string;
    refSlot: 1 | 2 | 3 | 4 | 5 | 6;
  }>;
  evaluatedValue: XRayEvaluatedValue;
  explanationId: string;
}

export type SkillAxis =
  | "formulas"
  | "data_cleaning"
  | "pivot_analytics"
  | "visualization"
  | "speed_shortcuts"
  | "automation";

export interface MissionStep {
  id: string;
  titleId: string;
  targetRange: string;
  instructionMd: string;
  staticHints: [string, string, string];
}

export interface HiddenTestSeed {
  seedName: string;
  sheet?: string;
  cellPatches: Record<string, CellValue>;
  expectedValues: Record<string, CellValue>;
}

export interface MissionAstChecks {
  requiredFunctions?: string[];
  forbiddenFunctions?: string[];
  forbiddenNumericLiterals?: number[];
  requireAnchorInvarianceOnRange?: string;
  requireModernLookup?: boolean;
  maxNestedIfDepth?: number;
}

export interface MissionGradingRules {
  sheet?: string;
  targetCells: string[];
  expectedValues: Record<string, CellValue>;
  expectedFormulasCanonical: Record<string, string>;
  hiddenTestSeeds: HiddenTestSeed[];
  astChecks: MissionAstChecks;
  efficiencyTarget: {
    maxHintsStage: 0 | 1 | 2;
    maxMoves?: number;
    maxTimeSec?: number;
  };
}

export interface DeepLessonVariable {
  symbol: string;
  meaningId: string;
  excelRef: string;
}

export interface DeepLessonSpec {
  conceptOverviewId: string;
  mathSection: {
    titleId: string;
    equationDisplay: string;
    variables: DeepLessonVariable[];
    workedExampleId: string;
  };
  excelMapping: {
    formulaPatternCanonical: string;
    argumentBreakdown: Array<{
      arg: string;
      roleId: string;
      example: string;
    }>;
    stepByStepExecutionId: string[];
  };
  whyUseThis: {
    reasonId: string;
    comparison: {
      badWayLabel: string;
      badWayExample: string;
      goodWayLabel: string;
      goodWayExample: string;
      verdictId: string;
    };
    realWorldUseCasesId: string[];
    commonPitfallId: string;
  };
}

export interface MissionDefinition {
  id: string;
  slug: string;
  tier: 0 | 1 | 2 | 3 | 4 | 5;
  moduleCode: string;
  trackSlug: string;
  mode: "guided" | "clinic" | "capstone";
  isBoss?: boolean;
  titleId: string;
  subtitleId: string;
  businessContextMd: string;
  deepLesson: DeepLessonSpec;
  skillWeights: Partial<Record<SkillAxis, number>>;
  estimatedMinutes: number;
  tags: string[];
  initialWorkbook: WorkbookSnapshot;
  steps: MissionStep[];
  gradingRules: MissionGradingRules;
  rootCauseQuestion?: {
    promptId: string;
    options: string[];
    correctIndex: number;
    explanationId: string;
  };
}

export type DiagnosticSeverity = "error" | "warning" | "info" | "success";

export interface AstDiagnostic {
  code: string;
  dimension: "D1" | "D2" | "D3" | "D4" | "D5";
  severity: DiagnosticSeverity;
  cell?: string;
  messageId: string;
}

export interface GradeResult {
  passed: boolean;
  stars: 0 | 1 | 2 | 3;
  dimensions: {
    d1Output: boolean;
    d2Structure: boolean;
    d3AnchorInvariance: boolean;
    d4Hygiene: boolean;
    d5Efficiency: boolean;
  };
  diagnostics: AstDiagnostic[];
  efficiencyScore: number;
  evaluatedTargetSummary: Array<{
    cell: string;
    actual: CellValue;
    expected: CellValue;
    match: boolean;
  }>;
}

export interface UserPreferences {
  argSeparator: ArgSeparator;
  osKeymap: OsKeymap;
  theme: "light" | "dark" | "system";
  audioEnabled: boolean;
  reducedMotion: boolean;
  displayName: string;
  updatedAt?: string;
}
