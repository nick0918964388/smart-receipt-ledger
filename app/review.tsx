import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Colors } from '@/src/constants/Colors';
import { CategoryPicker } from '@/src/components/CategoryPicker';
import { ItemEditor } from '@/src/components/ItemEditor';
import { useDatabase } from '@/src/contexts/DatabaseContext';
import { ParsedReceipt, ReceiptItem, Category } from '@/src/types/receipt';

const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', name: '餐飲', icon: 'restaurant-outline', color: '#FF6B6B' },
  { id: 'groceries', name: '日用品', icon: 'cart-outline', color: '#4ECDC4' },
  { id: 'transport', name: '交通', icon: 'car-outline', color: '#45B7D1' },
  { id: 'entertainment', name: '娛樂', icon: 'game-controller-outline', color: '#96CEB4' },
  { id: 'shopping', name: '購物', icon: 'bag-outline', color: '#FFEAA7' },
  { id: 'medical', name: '醫療', icon: 'medkit-outline', color: '#DDA0DD' },
  { id: 'other', name: '其他', icon: 'ellipsis-horizontal-outline', color: '#95A5A6' },
];

export default function ReviewScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { databaseService, isReady } = useDatabase();

  const params = useLocalSearchParams<{
    imageUri: string;
    parsedData: string;
    rawText: string;
  }>();

  const [storeName, setStoreName] = useState('');
  const [date, setDate] = useState('');
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('other');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (params.parsedData) {
      try {
        const parsed: ParsedReceipt = JSON.parse(params.parsedData);
        setStoreName(parsed.storeName || '');
        setDate(parsed.date || new Date().toISOString().split('T')[0]);
        setItems(
          parsed.items?.map((item, index) => ({
            id: `item-${index}`,
            name: item.name || '',
            quantity: item.quantity || 1,
            unitPrice: item.unitPrice || 0,
            totalPrice: item.totalPrice || item.unitPrice || 0,
          })) || []
        );
        if (parsed.category) {
          setSelectedCategory(parsed.category);
        }
      } catch (error) {
        console.error('Failed to parse receipt data:', error);
        Alert.alert('錯誤', '解析發票資料失敗');
      }
    }
  }, [params.parsedData]);

  const totalAmount = items.reduce((sum, item) => sum + item.totalPrice, 0);

  const handleAddItem = () => {
    const newItem: ReceiptItem = {
      id: `item-${Date.now()}`,
      name: '',
      quantity: 1,
      unitPrice: 0,
      totalPrice: 0,
    };
    setItems([...items, newItem]);
  };

  const handleUpdateItem = (id: string, updates: Partial<ReceiptItem>) => {
    setItems(
      items.map((item) => {
        if (item.id === id) {
          const updated = { ...item, ...updates };
          // Auto-calculate total price if quantity or unit price changes
          if ('quantity' in updates || 'unitPrice' in updates) {
            updated.totalPrice = updated.quantity * updated.unitPrice;
          }
          return updated;
        }
        return item;
      })
    );
  };

  const handleDeleteItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id));
  };

  const handleSave = async () => {
    if (!isReady || !databaseService) {
      Alert.alert('錯誤', '資料庫尚未準備好');
      return;
    }

    if (!storeName.trim()) {
      Alert.alert('錯誤', '請輸入商店名稱');
      return;
    }

    if (items.length === 0) {
      Alert.alert('錯誤', '請至少新增一個品項');
      return;
    }

    setIsSaving(true);

    try {
      await databaseService.saveReceipt({
        storeName: storeName.trim(),
        date,
        totalAmount,
        category: selectedCategory,
        imageUri: params.imageUri || null,
        rawText: params.rawText || null,
        items: items.filter((item) => item.name.trim()),
      });

      Alert.alert('成功', '發票已儲存', [
        {
          text: '確定',
          onPress: () => router.back(),
        },
      ]);
    } catch (error) {
      console.error('Failed to save receipt:', error);
      Alert.alert('錯誤', '儲存發票失敗');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    Alert.alert('放棄變更', '確定要放棄目前的編輯嗎？', [
      { text: '繼續編輯', style: 'cancel' },
      {
        text: '放棄',
        style: 'destructive',
        onPress: () => router.back(),
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView style={[styles.scrollView, { backgroundColor: colors.background }]}>
        <View style={styles.content}>
          {/* Image Preview */}
          {params.imageUri && (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: params.imageUri }}
                style={styles.receiptImage}
                resizeMode="contain"
              />
            </View>
          )}

          {/* Store Info */}
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              商店資訊
            </Text>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>商店名稱</Text>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, borderColor: colors.border },
                ]}
                value={storeName}
                onChangeText={setStoreName}
                placeholder="輸入商店名稱"
                placeholderTextColor={colors.tabIconDefault}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>日期</Text>
              <TextInput
                style={[
                  styles.input,
                  { color: colors.text, borderColor: colors.border },
                ]}
                value={date}
                onChangeText={setDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.tabIconDefault}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: colors.text }]}>分類</Text>
              <CategoryPicker
                categories={DEFAULT_CATEGORIES}
                selectedId={selectedCategory}
                onSelect={setSelectedCategory}
              />
            </View>
          </View>

          {/* Items */}
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                品項明細
              </Text>
              <TouchableOpacity
                style={[styles.addButton, { backgroundColor: colors.tint }]}
                onPress={handleAddItem}
              >
                <Ionicons name="add" size={20} color="#fff" />
                <Text style={styles.addButtonText}>新增</Text>
              </TouchableOpacity>
            </View>

            {items.length > 0 ? (
              items.map((item) => (
                <ItemEditor
                  key={item.id}
                  item={item}
                  onUpdate={(updates) => handleUpdateItem(item.id, updates)}
                  onDelete={() => handleDeleteItem(item.id)}
                />
              ))
            ) : (
              <View style={styles.emptyItems}>
                <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
                  尚無品項，請點擊「新增」按鈕
                </Text>
              </View>
            )}

            {/* Total */}
            <View style={[styles.totalRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.totalLabel, { color: colors.text }]}>
                總計
              </Text>
              <Text style={[styles.totalAmount, { color: colors.tint }]}>
                ${totalAmount.toLocaleString()}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Actions */}
      <View style={[styles.bottomActions, { backgroundColor: colors.card }]}>
        <TouchableOpacity
          style={[styles.actionButton, styles.cancelButton]}
          onPress={handleCancel}
        >
          <Text style={styles.cancelButtonText}>取消</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.actionButton,
            styles.saveButton,
            { backgroundColor: colors.tint },
            isSaving && styles.disabledButton,
          ]}
          onPress={handleSave}
          disabled={isSaving}
        >
          <Ionicons name="checkmark" size={20} color="#fff" />
          <Text style={styles.saveButtonText}>
            {isSaving ? '儲存中...' : '儲存'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 100,
  },
  imageContainer: {
    height: 200,
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  receiptImage: {
    width: '100%',
    height: '100%',
  },
  section: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyItems: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 16,
    marginTop: 8,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
  },
  totalAmount: {
    fontSize: 24,
    fontWeight: '700',
  },
  bottomActions: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  cancelButton: {
    backgroundColor: '#E0E0E0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  saveButton: {},
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  disabledButton: {
    opacity: 0.7,
  },
});
