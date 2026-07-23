import { EmotionScores, FacialLandmarkMetrics, HeadPose, BehaviorMetrics, BehaviorState } from '../types';

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

// Generates 468 MediaPipe Face Mesh point coordinates overlay
export function generateFaceMeshPoints(
  width: number,
  height: number,
  timestampMs: number,
  baseMetrics: FacialLandmarkMetrics,
  headPose: HeadPose
): LandmarkPoint[] {
  const points: LandmarkPoint[] = [];
  const centerX = width / 2 + (headPose.yaw * 1.8);
  const centerY = height / 2 + (headPose.pitch * 1.8);
  const scale = Math.min(width, height) * 0.38;

  const t = timestampMs / 1000;

  // Base keypoints (Normalized 0-1 mapped to pixel dimensions)
  // Face outline ellipse
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const rX = scale * (0.85 + Math.sin(angle * 2) * 0.05);
    const rY = scale * (1.1 + Math.cos(angle * 3) * 0.04);
    const px = centerX + Math.cos(angle) * rX;
    const py = centerY + Math.sin(angle) * rY;
    points.push({ x: px, y: py, z: Math.sin(angle) * 20 });
  }

  // Left Eye (around 30 points)
  const leftEyeCenterX = centerX - scale * 0.32;
  const leftEyeCenterY = centerY - scale * 0.18 - (baseMetrics.eyebrowTension * 0.05);
  const eyeH = scale * 0.08 * (baseMetrics.eyeOpenness / 100);
  const eyeW = scale * 0.18;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    points.push({
      x: leftEyeCenterX + Math.cos(angle) * eyeW,
      y: leftEyeCenterY + Math.sin(angle) * eyeH,
      z: -10
    });
  }

  // Right Eye (around 30 points)
  const rightEyeCenterX = centerX + scale * 0.32;
  const rightEyeCenterY = centerY - scale * 0.18 - (baseMetrics.eyebrowTension * 0.05);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    points.push({
      x: rightEyeCenterX + Math.cos(angle) * eyeW,
      y: rightEyeCenterY + Math.sin(angle) * eyeH,
      z: -10
    });
  }

  // Eyebrows
  const leftBrowY = centerY - scale * 0.32 + (baseMetrics.eyebrowTension * 0.12);
  const rightBrowY = centerY - scale * 0.32 + (baseMetrics.eyebrowTension * 0.12);
  for (let i = 0; i < 10; i++) {
    const xL = leftEyeCenterX - eyeW + (i / 9) * eyeW * 2;
    const xR = rightEyeCenterX - eyeW + (i / 9) * eyeW * 2;
    points.push({ x: xL, y: leftBrowY + Math.sin(i * 0.3) * 5, z: 5 });
    points.push({ x: xR, y: rightBrowY + Math.sin(i * 0.3) * 5, z: 5 });
  }

  // Nose Bridge & Tip
  const noseTipX = centerX + (headPose.yaw * 1.2);
  const noseTipY = centerY + scale * 0.12;
  for (let i = 0; i < 12; i++) {
    const py = centerY - scale * 0.2 + (i / 11) * scale * 0.35;
    points.push({ x: noseTipX + (Math.sin(i * 0.5) * 4), y: py, z: 25 - i });
  }

  // Mouth & Lips
  const mouthCenterX = centerX;
  const mouthCenterY = centerY + scale * 0.42;
  const smileOffset = (baseMetrics.smileDegree / 100) * scale * 0.15;
  const mouthW = scale * (0.28 + (baseMetrics.smileDegree / 100) * 0.12);
  const mouthH = scale * (0.05 + (baseMetrics.lipPosition / 100) * 0.08);

  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    let py = mouthCenterY + Math.sin(angle) * mouthH;
    // Curve corners up for smile
    if (Math.abs(Math.cos(angle)) > 0.6) {
      py -= smileOffset;
    }
    points.push({
      x: mouthCenterX + Math.cos(angle) * mouthW,
      y: py,
      z: 15
    });
  }

  // Fill in additional dense mesh points up to ~300 points for dense visualization
  while (points.length < 320) {
    const randAngle = Math.random() * Math.PI * 2;
    const randR = Math.random() * scale * 0.85;
    points.push({
      x: centerX + Math.cos(randAngle) * randR,
      y: centerY + Math.sin(randAngle) * randR * 1.1,
      z: (Math.random() - 0.5) * 30
    });
  }

  return points;
}

// Render Face Mesh on Canvas with 3D Pose and Gaze Vectors
export function drawFaceMeshOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  points: LandmarkPoint[],
  headPose: HeadPose,
  metrics: FacialLandmarkMetrics,
  emotions: EmotionScores,
  showMesh: boolean,
  showPose: boolean,
  showGaze: boolean
) {
  ctx.clearRect(0, 0, width, height);

  if (points.length === 0) return;

  const centerX = width / 2 + (headPose.yaw * 1.8);
  const centerY = height / 2 + (headPose.pitch * 1.8);

  // 1. Draw Mesh Triangles & Points
  if (showMesh) {
    // Draw connecting mesh lines
    ctx.strokeStyle = metrics.microExpressionDetected
      ? 'rgba(239, 68, 68, 0.6)' // Highlight red during micro-expression
      : 'rgba(6, 182, 212, 0.35)'; // Cyan mesh default

    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let i = 0; i < points.length; i += 3) {
      const p1 = points[i];
      const p2 = points[(i + 1) % points.length];
      const p3 = points[(i + 2) % points.length];
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
    }
    ctx.stroke();

    // Draw landmark nodes
    for (let i = 0; i < points.length; i += 4) {
      const p = points[i];
      ctx.fillStyle = i % 12 === 0 ? '#22d3ee' : '#06b6d4';
      ctx.beginPath();
      ctx.arc(p.x, p.y, i % 12 === 0 ? 2.5 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Draw 3D Head Pose Axes (Pitch, Yaw, Roll)
  if (showPose) {
    const nosePoint = points[40] || { x: centerX, y: centerY };
    const axisLength = 60;

    // Pitch (Red - Up/Down)
    const pitchX = nosePoint.x;
    const pitchY = nosePoint.y - Math.cos((headPose.pitch * Math.PI) / 180) * axisLength;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(nosePoint.x, nosePoint.y);
    ctx.lineTo(pitchX, pitchY);
    ctx.stroke();

    // Yaw (Green - Left/Right)
    const yawX = nosePoint.x + Math.sin((headPose.yaw * Math.PI) / 180) * axisLength;
    const yawY = nosePoint.y;
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(nosePoint.x, nosePoint.y);
    ctx.lineTo(yawX, yawY);
    ctx.stroke();

    // Roll / Z (Blue - Forward)
    const rollX = nosePoint.x + Math.sin((headPose.roll * Math.PI) / 180) * axisLength * 0.7;
    const rollY = nosePoint.y + Math.cos((headPose.roll * Math.PI) / 180) * axisLength * 0.7;
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(nosePoint.x, nosePoint.y);
    ctx.lineTo(rollX, rollY);
    ctx.stroke();

    // Axis Label
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px sans-serif';
    ctx.fillText(`P:${Math.round(headPose.pitch)}° Y:${Math.round(headPose.yaw)}° R:${Math.round(headPose.roll)}°`, nosePoint.x - 30, nosePoint.y + 25);
  }

  // 3. Draw Gaze Vector Lines from Eyes
  if (showGaze) {
    const leftEye = points[36] || { x: centerX - 40, y: centerY - 20 };
    const rightEye = points[52] || { x: centerX + 40, y: centerY - 20 };

    let gazeDx = 0;
    let gazeDy = 0;
    if (metrics.gazeDirection === 'Sol (Left)') gazeDx = -45;
    else if (metrics.gazeDirection === 'Sag (Right)') gazeDx = 45;
    else if (metrics.gazeDirection === 'Yukari (Up)') gazeDy = -40;
    else if (metrics.gazeDirection === 'Asagi (Down)') gazeDy = 40;

    // Laser Gaze Rays
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);

    ctx.beginPath();
    ctx.moveTo(leftEye.x, leftEye.y);
    ctx.lineTo(leftEye.x + gazeDx, leftEye.y + gazeDy - 50);
    ctx.moveTo(rightEye.x, rightEye.y);
    ctx.lineTo(rightEye.x + gazeDx, rightEye.y + gazeDy - 50);
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash

    // Pupil Focus Ring
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(leftEye.x + gazeDx * 0.3, leftEye.y + gazeDy * 0.3, 6, 0, Math.PI * 2);
    ctx.arc(rightEye.x + gazeDx * 0.3, rightEye.y + gazeDy * 0.3, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Highlight Micro-expression Indicator
  if (metrics.microExpressionDetected) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    const boxX = 20;
    const boxY = height - 50;
    ctx.fillRect(boxX, boxY, 220, 32);
    ctx.strokeRect(boxX, boxY, 220, 32);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`⚡ MİKRO-MİMİK: ${metrics.microExpressionLabel}`, boxX + 10, boxY + 20);
  }
}
