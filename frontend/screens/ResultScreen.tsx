import { RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../components/PrimaryButton';
import { RootStackParamList } from '../navigation/AppNavigator';
import { analyzePosture, createMockKeypoints } from '../utils/postureAnalysis';

type ResultScreenRouteProp = RouteProp<RootStackParamList, 'Result'>;
type ResultScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Result'>;

type ResultScreenProps = {
  route: ResultScreenRouteProp;
  navigation: ResultScreenNavigationProp;
};

export function ResultScreen({ route, navigation }: ResultScreenProps) {
  const { imageUri } = route.params;

  const analysis = useMemo(() => {
    const keypoints = createMockKeypoints();
    return analyzePosture(keypoints);
  }, []);

  const scoreColor = analysis.score >= 75 ? '#36D399' : '#FF6B6B';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image source={{ uri: imageUri }} style={styles.previewImage} />

      <Text style={styles.label}>Posture Score</Text>
      <Text style={[styles.score, { color: scoreColor }]}>{analysis.score}/100</Text>

      <View style={styles.metricCard}>
        <Text style={styles.metricTitle}>Detected Metrics</Text>
        <Text style={styles.metricText}>Neck Angle: {analysis.metrics.neckAngle}°</Text>
        <Text style={styles.metricText}>Shoulder Difference: {analysis.metrics.shoulderDifference}px</Text>
      </View>

      <View style={styles.issueCard}>
        <Text style={styles.issueTitle}>Posture Notes</Text>
        {analysis.issues.map((issue) => (
          <Text key={issue} style={[styles.issueText, { color: issue.includes('Great posture') ? '#36D399' : '#FF6B6B' }]}>
            • {issue}
          </Text>
        ))}
      </View>

      <PrimaryButton label="Scan Again" onPress={() => navigation.navigate('Camera')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F1115',
    flexGrow: 1,
    gap: 16,
    padding: 20,
  },
  previewImage: {
    borderRadius: 16,
    height: 360,
    width: '100%',
  },
  label: {
    color: '#AAB4C2',
    fontSize: 16,
    textAlign: 'center',
  },
  score: {
    fontSize: 52,
    fontWeight: '800',
    textAlign: 'center',
  },
  metricCard: {
    backgroundColor: '#171A21',
    borderRadius: 14,
    padding: 16,
  },
  metricTitle: {
    color: '#F4F7FA',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  metricText: {
    color: '#C5CEDA',
    fontSize: 15,
    marginBottom: 4,
  },
  issueCard: {
    backgroundColor: '#171A21',
    borderRadius: 14,
    padding: 16,
  },
  issueTitle: {
    color: '#F4F7FA',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  issueText: {
    fontSize: 15,
    marginBottom: 6,
  },
});
