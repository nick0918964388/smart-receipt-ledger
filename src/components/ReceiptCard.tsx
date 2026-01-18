/**
 * Receipt Card Component
 * Displays a receipt summary in a card format
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/src/constants/Colors';
import { Receipt, Category } from '@/src/types/receipt';

interface ReceiptCardProps {
  receipt: Receipt;
  onPress?: () => void;
}

const CATEGORY_CONFIG: Record<string, { icon: string; color: string; name: string }> = {
  food: { icon: 'restaurant-outline', color: '#FF6B6B', name: '餐飲' },
  groceries: { icon: 'cart-outline', color: '#4ECDC4', name: '日用品' },
  transport: { icon: 'car-outline', color: '#45B7D1', name: '交通' },
  entertainment: { icon: 'game-controller-outline', color: '#96CEB4', name: '娛樂' },
  shopping: { icon: 'bag-outline', color: '#FFEAA7', name: '購物' },
  medical: { icon: 'medkit-outline', color: '#DDA0DD', name: '醫療' },
  other: { icon: 'ellipsis-horizontal-outline', color: '#95A5A6', name: '其他' },
};

export function ReceiptCard({ receipt, onPress }: ReceiptCardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const categoryConfig = CATEGORY_CONFIG[receipt.category] || CATEGORY_CONFIG.other;

  // Format date
  const formattedDate = (() => {
    try {
      const date = new Date(receipt.date);
      return `${date.getMonth() + 1}/${date.getDate()}`;
    } catch {
      return receipt.date;
    }
  })();

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: colors.card }]}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View
        style={[styles.categoryIcon, { backgroundColor: categoryConfig.color + '20' }]}
      >
        <Ionicons
          name={categoryConfig.icon as any}
          size={24}
          color={categoryConfig.color}
        />
      </View>

      <View style={styles.content}>
        <Text
          style={[styles.storeName, { color: colors.text }]}
          numberOfLines={1}
        >
          {receipt.storeName}
        </Text>
        <View style={styles.details}>
          <Text style={[styles.date, { color: colors.tabIconDefault }]}>
            {formattedDate}
          </Text>
          <View style={styles.dot} />
          <Text style={[styles.category, { color: categoryConfig.color }]}>
            {categoryConfig.name}
          </Text>
          <View style={styles.dot} />
          <Text style={[styles.itemCount, { color: colors.tabIconDefault }]}>
            {receipt.items.length} 項
          </Text>
        </View>
      </View>

      <View style={styles.amountContainer}>
        <Text style={[styles.amount, { color: colors.text }]}>
          ${receipt.totalAmount.toLocaleString()}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    marginLeft: 12,
  },
  storeName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  details: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  date: {
    fontSize: 13,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#999',
    marginHorizontal: 6,
  },
  category: {
    fontSize: 13,
    fontWeight: '500',
  },
  itemCount: {
    fontSize: 13,
  },
  amountContainer: {
    marginLeft: 8,
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
  },
});
