import Svg, { Circle, Path } from 'react-native-svg';

// Icons from prototypes/app/index.html, on a 24 × 24 grid.
const icons = {
  leaf: ['M20 4C10 2 3 7 5 14c2 6 12 5 15-10Z', 'M3 21 16 8M9 15v-4m3 1h4'],
  back: ['m15 5-7 7 7 7'],
  check: ['m5 12 4 4L19 6'],
  wifi: ['M3 8a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0m-9 4a4 4 0 0 1 6 0'],
  bluetooth: ['m7 7 10 10-5 4V3l5 4L7 17'],
  arrow: ['m9 5 7 7-7 7'],
  qr: ['M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Z', 'M14 14h3v3m4-3v.01M14 21h.01M17 21h4v-4'],
  lock: ['M7.5 11h9a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.5v-5A2.5 2.5 0 0 1 7.5 11Z', 'M8 11V8a4 4 0 0 1 8 0v3'],
  user: ['M8.2 8.5a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0-7.6 0', 'M4.5 20a7.5 7.5 0 0 1 15 0'],
  trash: ['M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5m4-5v5'],
  plus: ['M12 4v16M4 12h16'],
  minus: ['M4 12h16'],
  alert: ['M12 4 2.8 19.5h18.4L12 4Z', 'M12 10v4m0 3v.01'],
  pot: ['M5 11h14l-1.6 9H6.6L5 11Z', 'M12 11V6m0 0c0-2 1.5-3 4-3 0 2.4-1.5 3.6-4 3Zm0 0c0-2-1.5-3-4-3 0 2.4 1.5 3.6 4 3Z'],
  bell: ['M5 16V9a7 7 0 0 1 14 0v7l2 2H3l2-2ZM9 21h6'],
  settings: [
    'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z',
    'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  ],
  drop: ['M12 3C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-12Z', 'M8 15c0 2 1 3 3 3'],
  clock: ['M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0', 'M12 7.5V12l3 2'],
  care: ['m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3L12 3Z'],
  offline: ['M3 8a14 14 0 0 1 4-2.4M11 4.6A14 14 0 0 1 21 8M6 12a9 9 0 0 1 3-1.8m5.5-.1A9 9 0 0 1 18 12m-9 4a4 4 0 0 1 6 0M3 3l18 18'],
  auto: ['M4 17a8 8 0 1 1 16 0', 'm12 17 4-5', 'M11 17a1 1 0 1 0 2 0a1 1 0 1 0-2 0'],
  schedule: ['M6.5 5h11a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z', 'M3.5 10h17M8 3v4m8-4v4'],
  manual: ['M9 12V5a1.8 1.8 0 0 1 3.6 0v6m0-1.5a1.8 1.8 0 0 1 3.6 0V14a6 6 0 0 1-6 6h-.7a5 5 0 0 1-4-2l-2.7-3.7a1.7 1.7 0 0 1 2.6-2.1L9 14'],
};

export type IconName = keyof typeof icons;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {icons[name].map((d) => (
        <Path key={d} d={d} />
      ))}
      {name === 'wifi' && <Circle cx={12} cy={20} r={0.5} />}
    </Svg>
  );
}
