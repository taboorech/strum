// Small text helpers.

import { Alert, Platform } from 'react-native';

/** Asks to confirm something; the browser has no Alert with buttons, so it uses confirm() there. */
export function confirmAction(title: string, message: string, yes: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Скасувати', style: 'cancel' },
    { text: yes, style: 'destructive', onPress: onYes },
  ]);
}
