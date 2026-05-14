import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Audio } from 'expo-av';

interface AudioPlayerProps {
  url: string;
  duration?: number;
}

export function AudioPlayer({ url, duration }: AudioPlayerProps) {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [sound]);

  const togglePlayback = async () => {
    if (sound) {
      if (isPlaying) {
        await sound.pauseAsync();
      } else {
        await sound.playAsync();
      }
    } else {
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true, rate: speed, shouldCorrectPitch: true },
        onPlaybackStatusUpdate
      );
      setSound(newSound);
    }
  };

  const onPlaybackStatusUpdate = (status: any) => {
    if (status.isLoaded) {
      setIsPlaying(status.isPlaying);
      if (status.didJustFinish) {
        setIsPlaying(false);
        sound?.setPositionAsync(0);
      }
    }
  };

  const toggleSpeed = async () => {
    const nextSpeed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(nextSpeed);
    if (sound) {
      await sound.setRateAsync(nextSpeed, true);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={togglePlayback} style={styles.playBtn}>
        <Text style={styles.playIcon}>{isPlaying ? '⏸️' : '▶️'}</Text>
      </TouchableOpacity>
      <View style={styles.waveform}>
        <Text style={styles.duration}>{duration ? `${duration}s` : 'Audio'}</Text>
      </View>
      <TouchableOpacity onPress={toggleSpeed} style={styles.speedBtn}>
        <Text style={styles.speedText}>{speed}x</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 12,
    minWidth: 160,
    gap: 8,
  },
  playBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIcon: { fontSize: 16 },
  waveform: { flex: 1 },
  duration: { fontSize: 12, color: '#666' },
  speedBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#eee',
    borderRadius: 4,
  },
  speedText: { fontSize: 10, fontWeight: '700' },
});
