import { Alert } from 'react-native';

/**
 * Feedback for a control that appears in the design but has no feature behind it yet.
 * It says so plainly instead of doing nothing.
 */
export function showComingSoon(feature: string): void {
  Alert.alert('Coming soon', `${feature} is not available yet.`);
}
