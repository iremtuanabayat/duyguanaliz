import { CSVRecord } from '../types';

export function formatCSVHeader(): string {
  return 'timestamp,emotion,confidence,stress_score,anxiety_score,face_id,head_pitch,head_yaw,head_roll,gaze_direction,blink_count,asymmetry_ratio\n';
}

export function formatCSVRow(record: CSVRecord): string {
  return `"${record.timestamp}","${record.emotion}",${record.confidence},${record.stress_score},${record.anxiety_score},"${record.face_id}",${record.head_pitch},${record.head_yaw},${record.head_roll},"${record.gaze_direction}",${record.blink_count},${record.asymmetry_ratio}\n`;
}

export function downloadCSVFile(records: CSVRecord[], filename = `affect_vision_log_${Date.now()}.csv`) {
  let content = formatCSVHeader();
  records.forEach((r) => {
    content += formatCSVRow(r);
  });

  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
