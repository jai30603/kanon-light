/** "2d left", "5h left", "40m left", "Ended". Pure. */
export function timeLeftLabel(endsAtIso: string, now: number): string {
  const ms = new Date(endsAtIso).getTime() - now;
  if (!(ms > 0)) return "Ended";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m left`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours}h left`;
  return `${Math.floor(hours / 24)}d left`;
}
