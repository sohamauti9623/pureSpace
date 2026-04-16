import { createStackNavigator } from '@react-navigation/stack';

import { CameraScreen } from '../screens/CameraScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ResultScreen } from '../screens/ResultScreen';

export type RootStackParamList = {
  Home: undefined;
  Camera: undefined;
  Result: { imageUri: string };
};

const Stack = createStackNavigator<RootStackParamList>();

export function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerStyle: { backgroundColor: '#171A21' },
        headerTintColor: '#F4F7FA',
        cardStyle: { backgroundColor: '#0F1115' },
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'FitPose AI' }} />
      <Stack.Screen name="Camera" component={CameraScreen} options={{ title: 'Capture Pose' }} />
      <Stack.Screen name="Result" component={ResultScreen} options={{ title: 'Your Result' }} />
    </Stack.Navigator>
  );
}
