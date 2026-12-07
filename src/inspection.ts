const stationMessages = [
  'The red marble takes the long way down the funnel.',
  'Five dominoes fall over to start one flywheel.',
  'The press stamps twice. The second stamp makes it official.',
  'The conveyor delivers the duck for a squeak inspection.',
];

const findings = [
  'Cleared for shallow water.',
  'Beak aligned within one breadcrumb.',
  'Certified for baths of up to one tub.',
  'Appointed supervisor of bubbles.',
  'Buoyancy warranty void in gravy.',
];

const squeaks = [
  'Squeak received. The duck has the floor.',
  'Pitch check passed. The inspector flinched.',
  'Squeak logged as a formal complaint.',
  'Second opinion requested. Still a squeak.',
];

export function stationMessage(station: number): string {
  return stationMessages[station] ?? 'Awaiting the next work order.';
}

export function inspectionTicket(count: number, color: string): string {
  const serial = String(count).padStart(3, '0');
  const finding = findings[Math.max(0, count - 1) % findings.length];
  return `${color} duck #${serial} passed. ${finding}`;
}

export function squeakMessage(n: number): string {
  return squeaks[Math.max(0, n - 1) % squeaks.length]!;
}
