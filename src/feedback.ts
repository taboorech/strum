// Sound and vibration after an answer, each switched off in Settings if the player prefers.

import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect } from 'react';
import { useAppStore } from './store';

/** Volume of the answer sounds, 0–1: noticeable, but not louder than the phone's own sounds. */
const VOLUME = 0.7;

/** Returns a function to call after each answer. */
export function useAnswerFeedback(): (right: boolean) => void {
  const soundOn = useAppStore((s) => s.soundOn);
  const vibrationOn = useAppStore((s) => s.vibrationOn);
  const correct = useAudioPlayer(require('../assets/sounds/correct.wav'));
  const wrong = useAudioPlayer(require('../assets/sounds/wrong.wav'));

  useEffect(() => {
    // Quiet when the phone is on silent, and never stop the player's music or podcast.
    void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    correct.volume = VOLUME;
    wrong.volume = VOLUME;
  }, [correct, wrong]);

  return useCallback(
    (right: boolean) => {
      if (soundOn) playFromStart(right ? correct : wrong);
      if (vibrationOn) {
        void Haptics.notificationAsync(
          right ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
        );
      }
    },
    [soundOn, vibrationOn, correct, wrong],
  );
}

/** A player stays at the end after playing, so rewind it first. */
function playFromStart(player: AudioPlayer) {
  void player.seekTo(0).then(() => player.play());
}
