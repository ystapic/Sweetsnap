import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { useCaptureStore } from '../src/store/captureStore';

export default function CameraScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [isCapturing, setIsCapturing] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [textDescription, setTextDescription] = useState('');
  const [emptyStomach, setEmptyStomach] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const flashScale = useSharedValue(1);
  const { setImageBase64, setTextDescription: setStoreDescription, setEmptyStomach: setStoreEmptyStomach } = useCaptureStore();

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
  }, []);

  const animatedFlashStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flashScale.value }],
  }));

  const handleCapture = async () => {
    if (isCapturing || !cameraRef.current) return;

    setIsCapturing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    flashScale.value = withSequence(withSpring(0.9), withSpring(1.1), withSpring(1));

    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.7 });
      if (photo?.base64) {
        setCapturedImage(photo.base64);
        setShowOptions(true);
      }
    } catch (error) {
      console.error('Error capturing photo:', error);
      Alert.alert('Error', 'Failed to capture photo. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handlePickImage = async () => {
    Haptics.selectionAsync();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0]?.base64) {
      setCapturedImage(result.assets[0].base64);
      setShowOptions(true);
    }
  };

  const handleAnalyze = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Store image data in Zustand store (avoids URL param size limits)
    setImageBase64(capturedImage);
    setStoreDescription(textDescription);
    setStoreEmptyStomach(emptyStomach);
    router.push('/analysis');
  };

  const handleRetake = () => {
    Haptics.selectionAsync();
    setCapturedImage(null);
    setShowOptions(false);
    setTextDescription('');
  };

  const handleClose = () => {
    Haptics.selectionAsync();
    router.back();
  };

  if (!permission) {
    return <View style={styles.container}><ActivityIndicator size="large" color="#6C63FF" /></View>;
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.permissionContainer}>
          <Ionicons name="camera-outline" size={80} color="#6C63FF" />
          <Text style={styles.permissionTitle}>Camera Access Needed</Text>
          <Text style={styles.permissionText}>Sweet Snap needs camera access to analyze your meals</Text>
          <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
            <Text style={styles.permissionButtonText}>Grant Access</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.galleryOnlyButton} onPress={handlePickImage}>
            <Text style={styles.galleryOnlyText}>Or pick from gallery</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Show options after capture
  if (showOptions && capturedImage) {
    return (
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.optionsContainer}>
            {/* Header */}
            <View style={styles.optionsHeader}>
              <TouchableOpacity style={styles.closeButton} onPress={handleRetake}>
                <Ionicons name="arrow-back" size={24} color="#FFF" />
              </TouchableOpacity>
              <Text style={styles.optionsTitle}>Add Details</Text>
              <View style={{ width: 44 }} />
            </View>

            {/* Preview */}
            <View style={styles.previewContainer}>
              <Animated.Image
                source={{ uri: `data:image/jpeg;base64,${capturedImage}` }}
                style={styles.previewImage}
                resizeMode="cover"
              />
            </View>

            {/* Description Input */}
            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>Describe your meal (optional)</Text>
              <TextInput
                style={styles.textInput}
                value={textDescription}
                onChangeText={setTextDescription}
                placeholder="e.g., Grilled chicken with rice and vegetables"
                placeholderTextColor="#666"
                multiline
                maxLength={200}
              />
              <Text style={styles.inputHint}>Adding a description improves accuracy</Text>
            </View>

            {/* Empty Stomach Toggle */}
            <TouchableOpacity
              style={[styles.toggleCard, emptyStomach && styles.toggleCardActive]}
              onPress={() => {
                Haptics.selectionAsync();
                setEmptyStomach(!emptyStomach);
              }}
            >
              <View style={styles.toggleContent}>
                <Ionicons name={emptyStomach ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={emptyStomach ? '#6C63FF' : '#666'} />
                <View style={styles.toggleText}>
                  <Text style={styles.toggleTitle}>Eating on empty stomach?</Text>
                  <Text style={styles.toggleSubtitle}>Affects insulin timing recommendations</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Analyze Button */}
            <TouchableOpacity style={styles.analyzeButton} onPress={handleAnalyze}>
              <Ionicons name="scan" size={24} color="#FFF" />
              <Text style={styles.analyzeButtonText}>Analyze Meal</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing={facing}>
        <SafeAreaView style={styles.overlay}>
          {/* Top bar */}
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
              <Ionicons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.instruction}>Center your meal</Text>
            <TouchableOpacity style={styles.flipButton} onPress={() => { Haptics.selectionAsync(); setFacing(facing === 'back' ? 'front' : 'back'); }}>
              <Ionicons name="camera-reverse" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>

          {/* Guide frame */}
          <View style={styles.guideContainer}>
            <View style={styles.guideFrame}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
          </View>

          {/* Bottom controls */}
          <View style={styles.bottomBar}>
            <TouchableOpacity style={styles.galleryButton} onPress={handlePickImage}>
              <Ionicons name="images" size={28} color="#FFF" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.captureButton} onPress={handleCapture} disabled={isCapturing} activeOpacity={0.8}>
              <Animated.View style={[styles.captureButtonInner, animatedFlashStyle]}>
                {isCapturing ? <ActivityIndicator size="small" color="#0A0A0A" /> : <Ionicons name="camera" size={32} color="#0A0A0A" />}
              </Animated.View>
            </TouchableOpacity>

            <View style={styles.spacer} />
          </View>
        </SafeAreaView>
      </CameraView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  camera: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'transparent' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12 },
  closeButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  flipButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  instruction: { color: '#FFF', fontSize: 16, fontWeight: '500' },
  guideContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  guideFrame: { width: 280, height: 280, position: 'relative' },
  corner: { position: 'absolute', width: 40, height: 40, borderColor: '#FFF' },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 16 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 16 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 16 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 16 },
  bottomBar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingBottom: 40, paddingHorizontal: 40 },
  galleryButton: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  captureButton: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.3)', justifyContent: 'center', alignItems: 'center', borderWidth: 4, borderColor: '#FFF' },
  captureButtonInner: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center' },
  spacer: { width: 56 },
  permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  permissionTitle: { fontSize: 24, fontWeight: '700', color: '#FFF', marginTop: 24, marginBottom: 12 },
  permissionText: { fontSize: 16, color: '#888', textAlign: 'center', marginBottom: 32 },
  permissionButton: { backgroundColor: '#6C63FF', paddingHorizontal: 32, paddingVertical: 16, borderRadius: 28 },
  permissionButtonText: { color: '#FFF', fontSize: 18, fontWeight: '600' },
  galleryOnlyButton: { marginTop: 20, padding: 12 },
  galleryOnlyText: { color: '#6C63FF', fontSize: 16 },
  optionsContainer: { flexGrow: 1, padding: 20 },
  optionsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  optionsTitle: { fontSize: 20, fontWeight: '600', color: '#FFF' },
  previewContainer: { width: '100%', height: 250, borderRadius: 16, overflow: 'hidden', marginBottom: 20 },
  previewImage: { width: '100%', height: '100%' },
  inputSection: { marginBottom: 16 },
  inputLabel: { color: '#888', fontSize: 14, marginBottom: 8 },
  textInput: { backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, color: '#FFF', fontSize: 16, minHeight: 80, textAlignVertical: 'top' },
  inputHint: { color: '#666', fontSize: 12, marginTop: 8 },
  toggleCard: { backgroundColor: '#1A1A1A', borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 2, borderColor: 'transparent' },
  toggleCardActive: { borderColor: '#6C63FF', backgroundColor: 'rgba(108, 99, 255, 0.1)' },
  toggleContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggleText: { flex: 1 },
  toggleTitle: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  toggleSubtitle: { color: '#888', fontSize: 13, marginTop: 2 },
  analyzeButton: { backgroundColor: '#6C63FF', borderRadius: 28, padding: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  analyzeButtonText: { color: '#FFF', fontSize: 18, fontWeight: '600' },
});
