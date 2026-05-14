import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Alert, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Audio } from 'expo-av';
import { uploadFile } from '../../shared/utils/upload';

interface MediaComposerProps {
  onSend: (url: string, type: 'image' | 'video' | 'audio', duration?: number) => void;
  conversationId: string;
}

export function MediaComposer({ onSend, conversationId }: MediaComposerProps) {
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      handleUpload(result.assets[0]);
    }
  };

  const handleUpload = async (asset: ImagePicker.ImagePickerAsset) => {
    setLoading(true);
    try {
      let uri = asset.uri;
      const type = asset.type === 'video' ? 'video' : 'image';

      if (type === 'image') {
        // Mandatory client-side compression
        const manipulated = await ImageManipulator.manipulateAsync(
          uri,
          [{ resize: { width: 1000 } }],
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );
        uri = manipulated.uri;
      }

      const fileName = `${Date.now()}-${asset.fileName || 'file'}`;
      const url = await uploadFile(uri, `conversations/${conversationId}/${type}s/${fileName}`);
      onSend(url, type, asset.duration ? Math.round(asset.duration / 1000) : undefined);
    } catch (e) {
      Alert.alert('Error', 'Failed to upload media');
    } finally {
      setLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
    } catch (err) {
      Alert.alert('Error', 'Failed to start recording');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    setRecording(null);
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      if (uri) {
        setLoading(true);
        const fileName = `${Date.now()}-audio.m4a`;
        const url = await uploadFile(uri, `conversations/${conversationId}/audios/${fileName}`);
        const status = await recording.getStatusAsync();
        onSend(url, 'audio', Math.round((status.durationMillis || 0) / 1000));
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to save recording');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="small" color="#222" />
      ) : (
        <>
          <TouchableOpacity onPress={pickImage} style={styles.btn}>
            <Text style={styles.icon}>🖼️</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            onPressIn={startRecording} 
            onPressOut={stopRecording}
            style={[styles.btn, recording && styles.recording]}
          >
            <Text style={styles.icon}>{recording ? '🛑' : '🎤'}</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 8,
  },
  btn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recording: {
    backgroundColor: '#ffcdd2',
    transform: [{ scale: 1.2 }],
  },
  icon: {
    fontSize: 18,
  },
});
