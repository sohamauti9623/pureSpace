import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { theme } from '../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function DashboardScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const { data: rooms = [], isLoading } = useQuery({
    queryKey: ['rooms'],
    queryFn: async () => {
      const token = await AsyncStorage.getItem('session_token');
      const response = await fetch(`${API_URL}/api/rooms`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch rooms');
      return response.json();
    },
  });

  const recentRooms = rooms.slice(0, 3);
  const completedCount = rooms.filter((r: any) => r.status === 'completed').length;
  const processingCount = rooms.filter((r: any) => r.status === 'processing').length;

  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.name || 'User'}</Text>
          </View>
          <TouchableOpacity style={styles.profileButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{completedCount}</Text>
            <Text style={styles.statLabel}>Transformed</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{processingCount}</Text>
            <Text style={styles.statLabel}>Processing</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{rooms.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsContainer}>
          <TouchableOpacity 
            style={styles.actionCard} 
            onPress={() => router.push('/upload')}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIcon, { backgroundColor: theme.colors.primary }]}>
              <Ionicons name="add-circle" size={32} color="#fff" />
            </View>
            <Text style={styles.actionTitle}>New Transform</Text>
            <Text style={styles.actionDesc}>Upload a room photo</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionCard} 
            onPress={() => router.push('/library')}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIcon, { backgroundColor: theme.colors.surfaceLighter }]}>
              <Ionicons name="grid" size={32} color={theme.colors.primary} />
            </View>
            <Text style={styles.actionTitle}>My Library</Text>
            <Text style={styles.actionDesc}>View all results</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Transformations */}
        {recentRooms.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Transformations</Text>
              <TouchableOpacity onPress={() => router.push('/library')}>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.recentList}>
              {recentRooms.map((room: any) => (
                <TouchableOpacity 
                  key={room.room_id} 
                  style={styles.recentItem}
                  onPress={() => router.push(`/room/${room.room_id}`)}
                  activeOpacity={0.8}
                >
                  <View style={styles.recentItemImage}>
                    {room.cleaned_image ? (
                      <View style={styles.thumbnailPlaceholder}>
                        <Ionicons name="checkmark-circle" size={24} color={theme.colors.success} />
                      </View>
                    ) : room.status === 'processing' ? (
                      <View style={styles.thumbnailPlaceholder}>
                        <Ionicons name="hourglass" size={24} color={theme.colors.warning} />
                      </View>
                    ) : (
                      <View style={styles.thumbnailPlaceholder}>
                        <Ionicons name="image" size={24} color={theme.colors.textMuted} />
                      </View>
                    )}
                  </View>
                  <View style={styles.recentItemInfo}>
                    <Text style={styles.recentItemTitle}>{room.name}</Text>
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
                  <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Empty State */}
        {rooms.length === 0 && !isLoading && (
          <View style={styles.emptyState}>
            <Ionicons name="images-outline" size={64} color={theme.colors.textMuted} />
            <Text style={styles.emptyStateTitle}>No transformations yet</Text>
            <Text style={styles.emptyStateDesc}>Upload your first room photo to get started</Text>
            <TouchableOpacity 
              style={styles.emptyStateButton}
              onPress={() => router.push('/upload')}
            >
              <Text style={styles.emptyStateButtonText}>Upload Photo</Text>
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
  scrollView: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  greeting: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
  },
  userName: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.text,
  },
  profileButton: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  statNumber: {
    fontSize: theme.fontSize.xxl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.primary,
  },
  statLabel: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  viewAllText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  actionCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  actionTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
    marginBottom: 4,
  },
  actionDesc: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  recentList: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xl,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  recentItemImage: {
    width: 56,
    height: 56,
    borderRadius: theme.borderRadius.sm,
    overflow: 'hidden',
    marginRight: theme.spacing.md,
  },
  thumbnailPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: theme.colors.surfaceLighter,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentItemInfo: {
    flex: 1,
  },
  recentItemTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.text,
    marginBottom: 4,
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
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  emptyStateTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  emptyStateDesc: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
  },
  emptyStateButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.borderRadius.md,
  },
  emptyStateButtonText: {
    color: '#fff',
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
  },
});
