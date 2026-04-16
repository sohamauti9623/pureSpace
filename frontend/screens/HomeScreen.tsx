import { StackNavigationProp } from '@react-navigation/stack';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../components/PrimaryButton';
import { RootStackParamList } from '../navigation/AppNavigator';

type HomeScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Home'>;

type HomeScreenProps = {
  navigation: HomeScreenNavigationProp;
};

export function HomeScreen({ navigation }: HomeScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>FitPose AI</Text>
      <Text style={styles.subtitle}>Capture one photo and get an instant posture score.</Text>

      <View style={styles.buttonContainer}>
        <PrimaryButton label="Scan Your Posture" onPress={() => navigation.navigate('Camera')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#0F1115',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    color: '#F4F7FA',
    fontSize: 42,
    fontWeight: '800',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    color: '#AAB4C2',
    fontSize: 16,
    maxWidth: 300,
    textAlign: 'center',
  },
  buttonContainer: {
    marginTop: 36,
    width: '100%',
  },
});
