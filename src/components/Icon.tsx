// Ionicons from @expo/vector-icons (bundled with Expo Go). Browse names at https://icons.expo.fyi

import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Ionicons>['name'];

interface Props {
  name: IconName;
  size?: number;
  color: string;
}

export function Icon({ name, size = 22, color }: Props) {
  return <Ionicons name={name} size={size} color={color} />;
}
