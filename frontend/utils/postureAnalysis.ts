export type PoseKeypoints = {
  neck: { x: number; y: number };
  leftShoulder: { x: number; y: number };
  rightShoulder: { x: number; y: number };
};

export type PostureAnalysisResult = {
  score: number;
  issues: string[];
  metrics: {
    neckAngle: number;
    shoulderDifference: number;
  };
};

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

export function createMockKeypoints(): PoseKeypoints {
  const baseShoulderY = 260;
  const tiltOffset = Math.random() * 20 - 10;

  return {
    neck: {
      x: 180 + Math.random() * 14 - 7,
      y: 200 + Math.random() * 24 - 12,
    },
    leftShoulder: {
      x: 130,
      y: baseShoulderY + tiltOffset,
    },
    rightShoulder: {
      x: 230,
      y: baseShoulderY - tiltOffset,
    },
  };
}

export function analyzePosture(keypoints: PoseKeypoints): PostureAnalysisResult {
  const shoulderMidX = (keypoints.leftShoulder.x + keypoints.rightShoulder.x) / 2;
  const shoulderMidY = (keypoints.leftShoulder.y + keypoints.rightShoulder.y) / 2;

  const dx = keypoints.neck.x - shoulderMidX;
  const dy = shoulderMidY - keypoints.neck.y;
  const neckAngle = Math.abs((Math.atan2(dx, dy) * 180) / Math.PI);
  const shoulderDifference = Math.abs(keypoints.leftShoulder.y - keypoints.rightShoulder.y);

  let score = 100;
  const issues: string[] = [];

  if (neckAngle > 6) {
    score -= Math.min(35, Math.round((neckAngle - 6) * 2.5));
    issues.push('Head tilt detected. Keep your neck centered.');
  }

  if (shoulderDifference > 8) {
    score -= Math.min(35, Math.round((shoulderDifference - 8) * 2));
    issues.push('Shoulders are uneven. Try leveling both shoulders.');
  }

  if (issues.length === 0) {
    issues.push('Great posture! Keep it up.');
  }

  return {
    score: clamp(Math.round(score)),
    issues,
    metrics: {
      neckAngle: Math.round(neckAngle * 10) / 10,
      shoulderDifference: Math.round(shoulderDifference * 10) / 10,
    },
  };
}
