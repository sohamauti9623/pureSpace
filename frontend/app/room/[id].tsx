import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ActivityIndicator, SafeAreaView, ScrollView, Alert, Platform, Dimensions } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { theme } from '../../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width: screenWidth } = Dimensions.get('window');

export default function RoomDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'before' | 'after'>('before');
  const [isDownloading, setIsDownloading] = useState(false);

  const { data: room, isLoading, refetch } = useQuery({
    queryKey: ['room', id],
    queryFn: async () => {
      const token = await AsyncStorage.getItem('session_token');
      const response = await fetch(`${API_URL}/api/rooms/${id}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch room');
      return response.json();
    },
    refetchInterval: (query) => {
      // Poll every 3 seconds while processing
      const data = query.state.data;
      return data?.status === 'processing' ? 3000 : false;
    },
  });

  useEffect(() => {
    if (room?.status === 'completed' && room?.cleaned_image) {
      setViewMode('after');
    }
  }, [room?.status]);

  const handleDownload = async () => {
    if (!room?.cleaned_image) return;

    setIsDownloading(true);
    try {
      if (Platform.OS === 'web') {
        // Web download
        const link = document.createElement('a');
        link.href = `data:image/jpeg;base64,${room.cleaned_image}`;
        link.download = `${room.name || 'room'}_transformed.jpg`;
        link.click();
      } else {
        // Mobile download/share
        const filename = `${FileSystem.documentDirectory}${room.name || 'room'}_transformed.jpg`;
        await FileSystem.writeAsStringAsync(filename, room.cleaned_image, {
          encoding: FileSystem.EncodingType.Base64,
        });
        await Sharing.shareAsync(filename);
      }
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Error', 'Failed to download image.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDelete = async () => {
    Alert.alert(
      'Delete Room',
      'Are you sure you want to delete this transformation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem('session_token');
              await fetch(`${API_URL}/api/rooms/${id}`, {
                method: 'DELETE',
                headers: token ? { 'Authorization': `Bearer ${token}` } : {},
                credentials: 'include',
              });
              queryClient.invalidateQueries({ queryKey: ['rooms'] });
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete room.');
            }
          },
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!room) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={64} color={theme.colors.error} />
          <Text style={styles.errorText}>Room not found</Text>
          <TouchableOpacity style={styles.backButtonAlt} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const currentImage = viewMode === 'before' ? room.original_image : room.cleaned_image;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{room.name}</Text>
        <TouchableOpacity onPress={handleDelete} style={styles.deleteButton}>
          <Ionicons name="trash-outline" size={24} color={theme.colors.error} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Image Display */}
        <View style={styles.imageContainer}>
          {room.status === 'processing' ? (
            <View style={styles.processingContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={styles.processingTitle}>AI is working its magic...</Text>
              <Text style={styles.processingText}>This typically takes 30-60 seconds</Text>
              <View style={styles.processingSteps}>
                <View style={styles.stepItem}>
                  <Ionicons name="checkmark-circle" size={20} color={theme.colors.success} />
                  <Text style={styles.stepText}>Image uploaded</Text>
                </View>
                <View style={styles.stepItem}>
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                  <Text style={styles.stepText}>Analyzing room structure</Text>
                </View>
                <View style={styles.stepItem}>
                  <Ionicons name="ellipse-outline" size={20} color={theme.colors.textMuted} />
                  <Text style={[styles.stepText, { color: theme.colors.textMuted }]}>Generating clean design</Text>
                </View>
              </View>
            </View>
          ) : room.status === 'failed' ? (
            <View style={styles.failedContainer}>
              <Ionicons name="close-circle" size={64} color={theme.colors.error} />
              <Text style={styles.failedTitle}>Processing Failed</Text>
              <Text style={styles.failedText}>{room.error_message || 'An error occurred during processing.'}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => router.push('/upload')}>
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : currentImage ? (
            <Image
              source={{ uri: `data:image/jpeg;base64,${currentImage}` }}
              style={styles.roomImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.noImageContainer}>
              <Ionicons name="image-outline" size={64} color={theme.colors.textMuted} />
              <Text style={styles.noImageText}>No image available</Text>
            </View>
          )}
        </View>

        {/* View Toggle (only show when completed) */}
        {room.status === 'completed' && room.cleaned_image && (
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggleButton, viewMode === 'before' && styles.toggleButtonActive]}
              onPress={() => setViewMode('before')}
            >
              <Ionicons 
                name="image-outline" 
                size={20} 
                color={viewMode === 'before' ? '#fff' : theme.colors.textSecondary} 
              />
              <Text style={[styles.toggleText, viewMode === 'before' && styles.toggleTextActive]}>
                Before
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleButton, viewMode === 'after' && styles.toggleButtonActive]}
              onPress={() => setViewMode('after')}
            >
              <Ionicons 
                name="sparkles" 
                size={20} 
                color={viewMode === 'after' ? '#fff' : theme.colors.textSecondary} 
              />
              <Text style={[styles.toggleText, viewMode === 'after' && styles.toggleTextActive]}>
                After
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Room Info */}
        <View style={styles.infoSection}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Status</Text>
            <View style={styles.statusBadge}>
              <View style={[
                styles.statusDot,
                room.status === 'completed' && { backgroundColor: theme.colors.success },
                room.status === 'processing' && { backgroundColor: theme.colors.warning },
                room.status === 'failed' && { backgroundColor: theme.colors.error },
                room.status === 'pending' && { backgroundColor: theme.colors.textMuted },
              ]} />
              <Text style={styles.statusText}>
                {room.status.charAt(0).toUpperCase() + room.status.slice(1)}
              </Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Created</Text>
            <Text style={styles.infoValue}>
              {new Date(room.created_at).toLocaleDateString()}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        {room.status === 'completed' && room.cleaned_image && (
          <View style={styles.actionsContainer}>
            <TouchableOpacity 
              style={styles.downloadButton}
              onPress={handleDownload}
              disabled={isDownloading}
            >
              {isDownloading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="download-outline" size={20} color="#fff" />
                  <Text style={styles.downloadButtonText}>Download Result</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  errorText: {
    fontSize: theme.fontSize.lg,
    color: theme.colors.text,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  backButtonAlt: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.borderRadius.md,
  },
  backButtonText: {
    color: '#fff',
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
    textAlign: 'center',
    marginHorizontal: theme.spacing.sm,
  },
  deleteButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
  },
  imageContainer: {
    marginTop: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    backgroundColor: theme.colors.surface,
    minHeight: 250,
  },
  roomImage: {
    width: '100%',
    aspectRatio: 4/3,
  },
  processingContainer: {
    padding: theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
  },
  processingTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  processingText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.xl,
  },
  processingSteps: {
    width: '100%',
    gap: theme.spacing.md,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  stepText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.text,
  },
  failedContainer: {
    padding: theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
  },
  failedTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.error,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  failedText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
  },
  retryButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.borderRadius.md,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
  },
  noImageContainer: {
    padding: theme.spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 250,
  },
  noImageText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.md,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: 4,
    marginTop: theme.spacing.lg,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    gap: theme.spacing.sm,
  },
  toggleButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  toggleText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  toggleTextActive: {
    color: '#fff',
  },
  infoSection: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  infoLabel: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
  },
  infoValue: {
    fontSize: theme.fontSize.md,
    color: theme.colors.text,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.text,
  },
  actionsContainer: {
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.xxl,
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    gap: theme.spacing.sm,
  },
  downloadButtonText: {
    color: '#fff',
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
  },
});
