import { RuleConfig, RuleType } from "@onchain-checkers/shared-types";

export const RULE_CONFIGS: Record<RuleType, RuleConfig> = {
  [RuleType.AMERICAN]: {
    name: "American Checkers",
    ruleType: RuleType.AMERICAN,
    boardSize: 8,
    rows: 3,
    mandatoryCapture: true,
    mandatoryMaximumCapture: false,
    flyingKings: false,
    backwardCapture: false,
    captureWithKing: true,
    multipleCaptures: true,
    menCaptureBackward: false,
    allowOrthogonalMovement: false,
  },

  [RuleType.INTERNATIONAL]: {
    name: "International Draughts",
    ruleType: RuleType.INTERNATIONAL,
    boardSize: 10,
    rows: 4,
    mandatoryCapture: true,
    mandatoryMaximumCapture: false, // MODIFIED: Allow player to choose any capture path
    flyingKings: true,
    backwardCapture: true,
    captureWithKing: true,
    multipleCaptures: true,
    menCaptureBackward: true,
    allowOrthogonalMovement: true, // MODIFIED: Allow horizontal and vertical movement
  },

  [RuleType.FRENCH]: {
    name: "French Checkers",
    ruleType: RuleType.FRENCH,
    boardSize: 10,
    rows: 4,
    mandatoryCapture: true,
    mandatoryMaximumCapture: true, // French requires maximum capture
    flyingKings: true,
    backwardCapture: true,
    captureWithKing: true,
    multipleCaptures: true,
    menCaptureBackward: false,
    allowOrthogonalMovement: false,
  },

  [RuleType.BRAZILIAN]: {
    name: "Brazilian Checkers",
    ruleType: RuleType.BRAZILIAN,
    boardSize: 8,
    rows: 3,
    mandatoryCapture: true,
    mandatoryMaximumCapture: true, // Brazilian requires maximum capture
    flyingKings: true,
    backwardCapture: true,
    captureWithKing: true,
    multipleCaptures: true,
    menCaptureBackward: true,
    allowOrthogonalMovement: false,
  },

  [RuleType.TURKISH]: {
    name: "Turkish Checkers",
    ruleType: RuleType.TURKISH,
    boardSize: 8,
    rows: 2,
    mandatoryCapture: true,
    mandatoryMaximumCapture: true, // Turkish requires maximum capture
    flyingKings: true,
    backwardCapture: true,
    captureWithKing: true,
    multipleCaptures: true,
    menCaptureBackward: true,
    allowOrthogonalMovement: true, // Turkish uses orthogonal movement
  },

  [RuleType.RUSSIAN]: {
    name: "Russian Checkers",
    ruleType: RuleType.RUSSIAN,
    boardSize: 8,
    rows: 3,
    mandatoryCapture: true,
    mandatoryMaximumCapture: true, // Russian requires maximum capture
    flyingKings: true,
    backwardCapture: true,
    captureWithKing: true,
    multipleCaptures: true,
    menCaptureBackward: true,
    allowOrthogonalMovement: false,
  },

  // TEMPORARILY COMMENTED OUT - African rules are identical to International for testing
  [RuleType.AFRICAN]: {
    name: "African Draft",
    ruleType: RuleType.AFRICAN,
    boardSize: 10,
    rows: 4,
    mandatoryCapture: true,
    mandatoryMaximumCapture: false, // African does NOT require maximum capture
    flyingKings: true,
    backwardCapture: true,
    captureWithKing: true,
    multipleCaptures: true,
    menCaptureBackward: true,
    allowOrthogonalMovement: true, // TESTING: Allow orthogonal movement like International
  },
};

export function getRuleConfig(ruleType: RuleType): RuleConfig {
  return RULE_CONFIGS[ruleType];
}
