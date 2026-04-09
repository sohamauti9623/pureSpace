import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, FlatList, SafeAreaView, ActivityIndicator, Dimensions, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { theme } from '../src/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const { width: screenWidth } = Dimensions.get('window');
const numColumns = 2;
const itemWidth = (screenWidth - theme.spacing.lg * 2 - theme.spacing.md) / numColumns;

interface Room {
  room_id: string;
  name: string;
  original_image: string;
  cleaned_image: string | null;
  status: string;
  created_at: string;
}

export default function LibraryScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'completed' | 'processing'>('all');

  const { data: rooms = [], isLoading, refetch } = useQuery({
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

  const filteredRooms = rooms.filter((room: Room) => {
    if (filter === 'all') return true;
    if (filter === 'completed') return room.status === 'completed';
    if (filter === 'processing') return room.status === 'processing' || room.status === 'pending';
    return true;
  });

  const renderItem = ({ item, index }: { item: Room; index: number }) => {
    const isLeftColumn = index % 2 === 0;
    const displayImage = item.cleaned_image || item.original_image;
    
    return (
      <TouchableOpacity
        style={[
          styles.gridItem,
          isLeftColumn ? { marginRight: theme.spacing.md / 2 } : { marginLeft: theme.spacing.md / 2 },
        ]}
        onPress={() => router.push(`/room/${item.room_id}`)}
        activeOpacity={0.8}
      >
        {displayImage ? (
          <Image
            source={{ uri: `data:image/jpeg;base64,${displayImage}` }}
            style={styles.gridImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.gridImagePlaceholder}>
            <Ionicons name="image-outline" size={32} color={theme.colors.textMuted} />
          </View>
        )}
        
        {/* Status Overlay */}
        <View style={styles.statusOverlay}>
          {item.status === 'processing' ? (
            <View style={[styles.statusBadge, { backgroundColor: theme.colors.warning }]}>
              <ActivityIndicator size="small" color="#fff" />
            </View>
          ) : item.status === 'completed' ? (
            <View style={[styles.statusBadge, { backgroundColor: theme.colors.success }]}>
              <Ionicons name="checkmark" size={16} color="#fff" />
            </View>
          ) : item.status === 'failed' ? (
            <View style={[styles.statusBadge, { backgroundColor: theme.colors.error }]}>
              <Ionicons name="close" size={16} color="#fff" />
            </View>
          ) : null}
        </View>
        
        {/* Title Overlay */}
        <View style={styles.titleOverlay}>
          <Text style={styles.gridTitle} numberOfLines={1}>{item.name}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Library</Text>
        <TouchableOpacity onPress={() => router.push('/upload')} style={styles.addButton}>
          <Ionicons name="add" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
            All ({rooms.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'completed' && styles.filterTabActive]}
          onPress={() => setFilter('completed')}
        >
          <Text style={[styles.filterText, filter === 'completed' && styles.filterTextActive]}>
            Completed
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'processing' && styles.filterTabActive]}
          onPress={() => setFilter('processing')}
        >
          <Text style={[styles.filterText, filter === 'processing' && styles.filterTextActive]}>
            Processing
          </Text>
        </TouchableOpacity>
      </View>

      {/* Grid */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : filteredRooms.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="images-outline" size={64} color={theme.colors.textMuted} />
          <Text style={styles.emptyTitle}>No rooms found</Text>
          <Text style={styles.emptyText}>
            {filter === 'all' 
              ? 'Upload your first room to get started'
              : `No ${filter} rooms yet`}
          </Text>
          {filter === 'all' && (
            <TouchableOpacity 
              style={styles.emptyButton}
              onPress={() => router.push('/upload')}
            >
              <Text style={styles.emptyButtonText}>Upload Room</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredRooms}
          renderItem={renderItem}
          keyExtractor={(item) => item.room_id}
          numColumns={numColumns}
          contentContainerStyle={styles.gridContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={refetch}
              tintColor={theme.colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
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
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
  },
  addButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  filterTab: {
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surface,
  },
  filterTabActive: {
    backgroundColor: theme.colors.primary,
  },
  filterText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeight.medium,
  },
  filterTextActive: {
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  emptyTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.text,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  emptyText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
  },
  emptyButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.borderRadius.md,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
  },
  gridContainer: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  gridItem: {
    width: itemWidth,
    aspectRatio: 1,
    borderRadius: theme.borderRadius.md,
    overflow: 'hidden',
    marginBottom: theme.spacing.md,
    backgroundColor: theme.colors.surface,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridImagePlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceLighter,
  },
  statusOverlay: {
    position: 'absolute',
    top: theme.spacing.sm,
    right: theme.spacing.sm,
  },
  statusBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: theme.spacing.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  gridTitle: {
    fontSize: theme.fontSize.sm,
    color: '#fff',
    fontWeight: theme.fontWeight.medium,
  },
});
