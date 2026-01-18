/**
 * Item Editor Component
 * Editable row for receipt items
 */

import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/src/constants/Colors';
import { ReceiptItem } from '@/src/types/receipt';

interface ItemEditorProps {
  item: ReceiptItem;
  onUpdate: (updates: Partial<ReceiptItem>) => void;
  onDelete: () => void;
}

export function ItemEditor({ item, onUpdate, onDelete }: ItemEditorProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const handlePriceChange = (text: string) => {
    const price = parseFloat(text.replace(/[^0-9.]/g, '')) || 0;
    onUpdate({ unitPrice: price, totalPrice: price * item.quantity });
  };

  const handleQuantityChange = (text: string) => {
    const qty = parseInt(text.replace(/[^0-9]/g, ''), 10) || 1;
    onUpdate({ quantity: qty, totalPrice: item.unitPrice * qty });
  };

  return (
    <View style={[styles.container, { borderBottomColor: colors.border }]}>
      <View style={styles.mainRow}>
        <TextInput
          style={[styles.nameInput, { color: colors.text }]}
          value={item.name}
          onChangeText={(text) => onUpdate({ name: text })}
          placeholder="品項名稱"
          placeholderTextColor={colors.tabIconDefault}
        />
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={onDelete}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close-circle" size={22} color={colors.error} />
        </TouchableOpacity>
      </View>

      <View style={styles.detailsRow}>
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: colors.tabIconDefault }]}>
            數量
          </Text>
          <TextInput
            style={[
              styles.smallInput,
              { color: colors.text, borderColor: colors.border },
            ]}
            value={item.quantity.toString()}
            onChangeText={handleQuantityChange}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: colors.tabIconDefault }]}>
            單價
          </Text>
          <View style={styles.priceInputWrapper}>
            <Text style={[styles.currency, { color: colors.tabIconDefault }]}>
              $
            </Text>
            <TextInput
              style={[
                styles.priceInput,
                { color: colors.text, borderColor: colors.border },
              ]}
              value={item.unitPrice.toString()}
              onChangeText={handlePriceChange}
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={styles.totalGroup}>
          <Text style={[styles.label, { color: colors.tabIconDefault }]}>
            小計
          </Text>
          <Text style={[styles.totalPrice, { color: colors.tint }]}>
            ${item.totalPrice.toLocaleString()}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  nameInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    padding: 0,
  },
  deleteButton: {
    marginLeft: 8,
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputGroup: {
    marginRight: 16,
  },
  label: {
    fontSize: 12,
    marginBottom: 4,
  },
  smallInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 14,
    width: 50,
    textAlign: 'center',
  },
  priceInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currency: {
    fontSize: 14,
    marginRight: 2,
  },
  priceInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 14,
    width: 80,
    textAlign: 'right',
  },
  totalGroup: {
    marginLeft: 'auto',
    alignItems: 'flex-end',
  },
  totalPrice: {
    fontSize: 16,
    fontWeight: '600',
  },
});
