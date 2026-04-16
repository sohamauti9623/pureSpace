import { StackNavigationProp } from '@react-navigation/stack';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../components/PrimaryButton';
import { RootStackParamList } from '../navigation/AppNavigator';

type CameraScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Camera'>;

type CameraScreenProps = {
  navigation: CameraScreenNavigationProp;
};

export function CameraScreen({ navigation }: CameraScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [isCapturing, setIsCapturing] = useState(false);
  const cameraRef = useRef<CameraView | null>(null);

  const takePhoto = async () => {
    if (!cameraRef.current || isCapturing) {
      return;
    }

    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (photo?.uri) {
        navigation.navigate('Result', { imageUri: photo.uri });
      }
    } finally {
      setIsCapturing(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.centeredContainer}>
        <Text style={styles.infoText}>Checking camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centeredContainer}>
        <Text style={styles.infoText}>Camera access is required to scan your posture.</Text>
        <View style={styles.permissionButton}>
          <PrimaryButton label="Allow Camera Access" onPress={requestPermission} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing={CameraType.front} />

      <View style={styles.captureContainer}>
        <PrimaryButton label="Capture" onPress={takePhoto} loading={isCapturing} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000',
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  centeredContainer: {
    alignItems: 'center',
    backgroundColor: '#0F1115',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  permissionButton: {
    marginTop: 24,
    width: '100%',
  },
  infoText: {
    color: '#F4F7FA',
    fontSize: 16,
    textAlign: 'center',
  },
  captureContainer: {
    backgroundColor: 'rgba(15, 17, 21, 0.7)',
    bottom: 0,
    padding: 20,
    position: 'absolute',
    width: '100%',
  },
});
