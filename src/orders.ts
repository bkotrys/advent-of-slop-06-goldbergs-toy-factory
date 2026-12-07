export type ToyKind = 'duck' | 'robot' | 'rocket';
export type Route = 'spiral' | 'bypass';
export type Fault = 'none' | 'flat' | 'overblown';

export interface Order {
  kind: ToyKind;
  code: string;
  name: string;
  customer: string;
  brief: string;
  min: number;
  max: number;
  rate: number;
}

export const orders: Order[] = [
  {
    kind: 'duck',
    code: 'NS-01',
    name: 'Bathysphere Duck',
    customer: 'Municipal Bath Club',
    brief: 'Stamp a round belly. Our lifeguard is tired of rescuing the duck.',
    min: 45,
    max: 65,
    rate: 18,
  },
  {
    kind: 'robot',
    code: 'NS-02',
    name: 'Tin Butler',
    customer: 'Hotel Rivet',
    brief: 'Press both knees straight. The tea tray must stay level.',
    min: 62,
    max: 76,
    rate: 22,
  },
  {
    kind: 'rocket',
    code: 'NS-03',
    name: 'Pocket Moonshot',
    customer: 'Backyard Space Agency',
    brief: 'Form a stiff nose cone. We have one ceiling tile left.',
    min: 77,
    max: 87,
    rate: 26,
  },
];

const reports = {
  duck: {
    flat: 'The belly folded flat. The lifeguard has gone in again.',
    overblown: 'The belly inflated around the beak. All quacks are now internal.',
    none: 'Belly round, beak clear. Approved for the deep end of the tub.',
  },
  robot: {
    flat: 'Both knees buckled. Tea is now served at floor level.',
    overblown: 'The chest swelled past the tray. The butler can only serve himself.',
    none: 'Knees straight. A full cup of tea survived the bow.',
  },
  rocket: {
    flat: 'The nose cone drooped. The launch corridor now includes the carpet.',
    overblown: 'The hull ballooned. It is wider than the launch tube.',
    none: 'Nose cone true. Flight clearance extends to the garden fence.',
  },
};

export function gradeOrder(order: Order, psi: number, route: Route) {
  // Judge the same whole-PSI reading the operator sees on the gauge.
  const pressure = Number.isFinite(psi) ? Math.round(psi) : 0;
  const fault: Fault = pressure < order.min ? 'flat' : pressure > order.max ? 'overblown' : 'none';
  const message = reports[order.kind][fault];
  if (fault !== 'none') {
    return { fault, points: 0, title: fault === 'flat' ? 'Under pressure' : 'Over pressure', message };
  }
  const halfWindow = (order.max - order.min) / 2;
  const precision = 1 - Math.abs(pressure - (order.min + halfWindow)) / halfWindow;
  const points = 60 + Math.round(40 * precision) + (route === 'bypass' ? 15 : 0);
  return { fault, points, title: 'Inspection passed', message };
}
